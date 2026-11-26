package com.facposmobile.recovery

import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.database.DatabaseErrorHandler
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteException
import android.database.sqlite.SQLiteOpenHelper
import java.security.MessageDigest
import java.util.UUID

/** Durable GET-only recovery work. OBSERVED is metadata delivery, never financial completion. */
internal class StatusReadOutboxJournal(
    context: Context,
    private val nowMillis: () -> Long = System::currentTimeMillis,
) : SQLiteOpenHelper(context.applicationContext, "fac_pos_status_read_outbox_v1.db", null, 1,
    DatabaseErrorHandler { _ -> throw SQLiteException("Status outbox unreadable") }) {

    enum class Kind { SALE_STATUS, HOLD_REVIEW_STATUS }
    enum class State { READY, LEASED, OBSERVED, MANUAL_REVIEW }
    data class Scope(val originHash: String, val actor: UUID, val merchant: UUID, val store: UUID) {
        init { require(originHash.matches(Regex("[0-9a-f]{64}"))) }
        fun args() = arrayOf(originHash, actor.toString(), merchant.toString(), store.toString())
    }
    data class Target(val kind: Kind, val terminal: UUID, val transaction: UUID,
        val caseId: UUID? = null, val request: UUID? = null, val evidence: UUID? = null) {
        init {
            require(if (kind == Kind.SALE_STATUS) caseId == null && request == null && evidence == null
                else caseId != null && request != null && evidence != null)
        }
        val intentId: UUID get() = if (kind == Kind.SALE_STATUS) transaction else requireNotNull(request)
    }
    data class Work(val target: Target, val referenceDigest: String, val state: State, val attempts: Int,
        val version: Int, val nextAttemptAt: Long, val leaseToken: UUID?, val leaseUntil: Long?)
    data class Lease(val kind: Kind, val intentId: UUID, val referenceDigest: String,
        val version: Int, val token: UUID) {
        init {
            require(referenceDigest.matches(Regex("[0-9a-f]{64}")))
            require(version in 1..10)
        }
    }

    override fun onConfigure(db: SQLiteDatabase) {
        super.onConfigure(db)
        db.execSQL("PRAGMA synchronous=FULL")
        db.setForeignKeyConstraintsEnabled(true)
    }
    override fun onCreate(db: SQLiteDatabase) {
        listOf(CREATE_WORK, CREATE_HISTORY, NO_REPLACE, VALID_TRANSITION, NO_DELETE,
            HISTORY_INSERT_GUARD, HISTORY_NO_UPDATE, HISTORY_NO_DELETE,
            RECORD_INSERT, RECORD_UPDATE).forEach { db.execSQL(it) }
    }
    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        throw SQLiteException("Status outbox migration unavailable")
    }
    override fun onDowngrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        throw SQLiteException("Status outbox downgrade forbidden")
    }

    /** Stable work identity comes from the existing durable operation, not a retry-generated UUID. */
    fun enqueue(scope: Scope, target: Target): Work = transaction { db ->
        val digest = digest(scope, target)
        val existing = find(db, scope, target.kind, target.intentId)
        if (existing != null) {
            if (existing.target != target || existing.referenceDigest != digest) conflict()
            existing
        } else {
            val now = now()
            db.insertOrThrow(TABLE, null, ContentValues().apply {
                put("origin_hash", scope.originHash); put("actor_id", scope.actor.toString())
                put("merchant_id", scope.merchant.toString()); put("store_id", scope.store.toString())
                put("kind", target.kind.name); put("intent_id", target.intentId.toString())
                put("terminal_id", target.terminal.toString()); put("transaction_id", target.transaction.toString())
                put("case_id", target.caseId?.toString()); put("request_id", target.request?.toString())
                put("evidence_id", target.evidence?.toString()); put("reference_sha", digest)
                put("state", "READY"); put("attempts", 0); put("version", 0)
                put("next_attempt_at", now); put("created_at", now); put("updated_at", now)
                put("last_event", "ENQUEUED")
            })
            find(db, scope, target.kind, target.intentId) ?: conflict()
        }
    }

    /** Exclusive lease/CAS. Expired work can only become another bounded status GET, never a write. */
    fun claim(scope: Scope): Work? = transaction { db ->
        val now = now()
        val expired = mutableListOf<Work>()
        db.query(TABLE, COLUMNS, "$SCOPE AND state='LEASED' AND lease_until<=?",
            scope.args() + now.toString(), null, null, "created_at,intent_id").use { cursor ->
            while (cursor.moveToNext()) expired += read(scope, cursor)
        }
        for (work in expired) {
            val last = work.attempts >= MAX_ATTEMPTS
            transition(db, scope, work, if (last) State.MANUAL_REVIEW else State.READY,
                if (last) "EXHAUSTED" else "LEASE_EXPIRED", now,
                if (last) work.nextAttemptAt else Math.addExact(now, backoff(work)), expired = true)
        }
        val work = db.query(TABLE, COLUMNS, "$SCOPE AND state='READY' AND next_attempt_at<=?",
            scope.args() + now.toString(), null, null, "created_at,intent_id", "1").use { cursor ->
            if (cursor.moveToFirst()) read(scope, cursor) else null
        }
        if (work == null) null else {
            val changed = db.update(TABLE, ContentValues().apply {
                put("state", "LEASED"); put("attempts", work.attempts + 1); put("version", work.version + 1)
                put("lease_token", UUID.randomUUID().toString()); put("lease_until", Math.addExact(now, LEASE_MS))
                put("updated_at", now); put("last_event", "LEASED")
            }, "$SCOPE AND kind=? AND intent_id=? AND version=? AND state='READY' AND attempts<? AND next_attempt_at<=?",
                key(scope, work) + arrayOf(work.version.toString(), MAX_ATTEMPTS.toString(), now.toString()))
            if (changed != 1) conflict()
            find(db, scope, work.target.kind, work.target.intentId) ?: conflict()
        }
    }

    /** A strictly matching authenticated GET was observed. Does not clear either recovery journal. */
    fun observe(scope: Scope, lease: Lease) = finish(scope, lease, false, true)

    /** Only classified transient GET failures may retry; all other failures require manual review. */
    fun defer(scope: Scope, lease: Lease, manualReview: Boolean) = finish(scope, lease, manualReview, false)

    private fun finish(scope: Scope, lease: Lease, manual: Boolean, observed: Boolean) {
        transaction { db ->
            val work = find(db, scope, lease.kind, lease.intentId) ?: conflict()
            if (work.referenceDigest != lease.referenceDigest || work.version != lease.version
                || work.leaseToken != lease.token || work.state != State.LEASED) conflict()
            val now = now()
            val exhausted = work.attempts >= MAX_ATTEMPTS
            val state = if (observed) State.OBSERVED else if (manual || exhausted) State.MANUAL_REVIEW else State.READY
            val event = if (observed) "READ_OBSERVED" else if (manual) "REVIEW" else if (exhausted) "EXHAUSTED" else "RETRY"
            transition(db, scope, work, state, event, now,
                if (state == State.READY) Math.addExact(now, backoff(work)) else work.nextAttemptAt, expired = false)
        }
    }

    private fun transition(db: SQLiteDatabase, scope: Scope, work: Work, state: State,
        event: String, now: Long, next: Long, expired: Boolean) {
        val expiration = if (expired) "AND lease_until<=?" else "AND lease_until>?"
        val changed = db.update(TABLE, ContentValues().apply {
            put("state", state.name); put("version", work.version + 1); put("next_attempt_at", next)
            putNull("lease_token"); putNull("lease_until"); put("updated_at", now); put("last_event", event)
        }, "$SCOPE AND kind=? AND intent_id=? AND version=? AND reference_sha=? AND lease_token=? AND state='LEASED' $expiration",
            key(scope, work) + arrayOf(work.version.toString(), work.referenceDigest,
                requireNotNull(work.leaseToken).toString(), now.toString()))
        if (changed != 1) conflict()
    }

    private fun key(scope: Scope, work: Work) = scope.args() + arrayOf(work.target.kind.name, work.target.intentId.toString())
    private fun find(db: SQLiteDatabase, scope: Scope, kind: Kind, intent: UUID): Work? =
        db.query(TABLE, COLUMNS, "$SCOPE AND kind=? AND intent_id=?", scope.args() + arrayOf(kind.name, intent.toString()),
            null, null, null).use { cursor -> if (cursor.moveToFirst()) read(scope, cursor) else null }

    private fun read(scope: Scope, row: Cursor): Work {
        fun value(name: String) = row.getString(row.getColumnIndexOrThrow(name))
        fun uuid(name: String): UUID = SaleRecoveryScopeFactory.uuid(value(name))
        fun optionalId(name: String): UUID? = if (row.isNull(row.getColumnIndexOrThrow(name))) null else uuid(name)
        val target = Target(Kind.valueOf(value("kind")), uuid("terminal_id"), uuid("transaction_id"),
            optionalId("case_id"), optionalId("request_id"), optionalId("evidence_id"))
        if (target.intentId != uuid("intent_id") || digest(scope, target) != value("reference_sha")) conflict()
        return Work(target, value("reference_sha"), State.valueOf(value("state")),
            row.getInt(row.getColumnIndexOrThrow("attempts")), row.getInt(row.getColumnIndexOrThrow("version")),
            row.getLong(row.getColumnIndexOrThrow("next_attempt_at")), optionalId("lease_token"),
            if (row.isNull(row.getColumnIndexOrThrow("lease_until"))) null else row.getLong(row.getColumnIndexOrThrow("lease_until")))
    }

    private fun now(): Long = nowMillis().also { require(it in 0..8_639_999_999_900_000L) }
    private fun backoff(work: Work): Long {
        val base = 1_000L shl (work.attempts - 1).coerceIn(0, 4)
        return base + work.referenceDigest.take(8).toLong(16) % (base / 4 + 1)
    }
    private fun digest(scope: Scope, target: Target): String {
        val fields = listOf("fac-pos-status-read:v1", *scope.args(), target.kind.name, target.intentId.toString(),
            target.terminal.toString(), target.transaction.toString(), target.caseId?.toString() ?: "-",
            target.request?.toString() ?: "-", target.evidence?.toString() ?: "-")
        return MessageDigest.getInstance("SHA-256").digest(fields.joinToString("\n").toByteArray(Charsets.UTF_8))
            .joinToString("") { "%02x".format(it.toInt() and 0xff) }
    }
    private fun <T> transaction(operation: (SQLiteDatabase) -> T): T {
        val db = writableDatabase
        db.beginTransaction()
        try {
            val result = operation(db)
            db.setTransactionSuccessful()
            return result
        } finally { db.endTransaction() }
    }
    private fun conflict(): Nothing = throw SQLiteException("Status outbox conflict")

    private companion object {
        const val TABLE = "status_read_outbox"
        const val SCOPE = "origin_hash=? AND actor_id=? AND merchant_id=? AND store_id=?"
        const val LEASE_MS = 30_000L
        const val MAX_ATTEMPTS = 5
        val COLUMNS = arrayOf("kind", "intent_id", "terminal_id", "transaction_id", "case_id", "request_id", "evidence_id",
            "reference_sha", "state", "attempts", "version", "next_attempt_at", "lease_token", "lease_until")
        const val CREATE_WORK = """
            CREATE TABLE status_read_outbox (
                origin_hash TEXT NOT NULL CHECK(length(origin_hash)=64 AND origin_hash NOT GLOB '*[^0-9a-f]*'),
                actor_id TEXT NOT NULL CHECK(length(actor_id)=36), merchant_id TEXT NOT NULL CHECK(length(merchant_id)=36),
                store_id TEXT NOT NULL CHECK(length(store_id)=36),
                kind TEXT NOT NULL CHECK(kind IN ('SALE_STATUS','HOLD_REVIEW_STATUS')),
                intent_id TEXT NOT NULL CHECK(length(intent_id)=36), terminal_id TEXT NOT NULL CHECK(length(terminal_id)=36),
                transaction_id TEXT NOT NULL CHECK(length(transaction_id)=36), case_id TEXT, request_id TEXT, evidence_id TEXT,
                reference_sha TEXT NOT NULL CHECK(length(reference_sha)=64 AND reference_sha NOT GLOB '*[^0-9a-f]*'),
                state TEXT NOT NULL CHECK(state IN ('READY','LEASED','OBSERVED','MANUAL_REVIEW')),
                attempts INTEGER NOT NULL CHECK(attempts BETWEEN 0 AND 5), version INTEGER NOT NULL CHECK(version BETWEEN 0 AND 10),
                next_attempt_at INTEGER NOT NULL CHECK(next_attempt_at>=created_at AND next_attempt_at<=8640000000000000),
                lease_token TEXT, lease_until INTEGER, created_at INTEGER NOT NULL CHECK(created_at>=0),
                updated_at INTEGER NOT NULL CHECK(updated_at>=created_at AND updated_at<=8640000000000000),
                last_event TEXT NOT NULL CHECK(last_event IN ('ENQUEUED','LEASED','READ_OBSERVED','RETRY','LEASE_EXPIRED','REVIEW','EXHAUSTED')),
                PRIMARY KEY(origin_hash,actor_id,merchant_id,store_id,kind,intent_id),
                CHECK((kind='SALE_STATUS' AND intent_id=transaction_id AND case_id IS NULL AND request_id IS NULL AND evidence_id IS NULL)
                  OR (kind='HOLD_REVIEW_STATUS' AND case_id IS NOT NULL AND request_id IS NOT NULL AND evidence_id IS NOT NULL
                    AND intent_id=request_id AND length(case_id)=36 AND length(request_id)=36 AND length(evidence_id)=36)),
                CHECK((state='LEASED' AND attempts>0 AND version=attempts*2-1 AND lease_token IS NOT NULL AND lease_until IS NOT NULL
                    AND length(lease_token)=36 AND lease_until=updated_at+30000 AND last_event='LEASED')
                  OR (state<>'LEASED' AND version=attempts*2 AND lease_token IS NULL AND lease_until IS NULL)),
                CHECK((state='READY' AND attempts<5 AND last_event IN ('ENQUEUED','RETRY','LEASE_EXPIRED'))
                  OR (state='LEASED' AND last_event='LEASED') OR (state='OBSERVED' AND last_event='READ_OBSERVED')
                  OR (state='MANUAL_REVIEW' AND last_event IN ('REVIEW','EXHAUSTED')))
            )
        """
        const val CREATE_HISTORY = """
            CREATE TABLE status_read_outbox_history (
                origin_hash TEXT NOT NULL, actor_id TEXT NOT NULL, merchant_id TEXT NOT NULL, store_id TEXT NOT NULL,
                kind TEXT NOT NULL, intent_id TEXT NOT NULL, version INTEGER NOT NULL, state TEXT NOT NULL,
                attempts INTEGER NOT NULL, event TEXT NOT NULL, occurred_at INTEGER NOT NULL, next_attempt_at INTEGER NOT NULL,
                PRIMARY KEY(origin_hash,actor_id,merchant_id,store_id,kind,intent_id,version),
                FOREIGN KEY(origin_hash,actor_id,merchant_id,store_id,kind,intent_id)
                  REFERENCES status_read_outbox(origin_hash,actor_id,merchant_id,store_id,kind,intent_id)
            )
        """
        const val NO_REPLACE = """
            CREATE TRIGGER status_outbox_no_replace BEFORE INSERT ON status_read_outbox
            WHEN NEW.state<>'READY' OR NEW.attempts<>0 OR NEW.version<>0 OR NEW.last_event<>'ENQUEUED'
              OR NEW.created_at<>NEW.updated_at OR NEW.created_at<>NEW.next_attempt_at
              OR EXISTS(SELECT 1 FROM status_read_outbox WHERE origin_hash=NEW.origin_hash AND actor_id=NEW.actor_id
                AND merchant_id=NEW.merchant_id AND store_id=NEW.store_id AND kind=NEW.kind AND intent_id=NEW.intent_id)
              OR (SELECT count(*) FROM status_read_outbox WHERE origin_hash=NEW.origin_hash AND actor_id=NEW.actor_id
                AND merchant_id=NEW.merchant_id AND store_id=NEW.store_id AND state IN ('READY','LEASED'))>=200
            BEGIN SELECT RAISE(ABORT,'Status outbox preparation conflict'); END
        """
        const val VALID_TRANSITION = """
            CREATE TRIGGER status_outbox_transition BEFORE UPDATE ON status_read_outbox
            WHEN NEW.origin_hash IS NOT OLD.origin_hash OR NEW.actor_id IS NOT OLD.actor_id
              OR NEW.merchant_id IS NOT OLD.merchant_id OR NEW.store_id IS NOT OLD.store_id OR NEW.kind IS NOT OLD.kind
              OR NEW.intent_id IS NOT OLD.intent_id OR NEW.terminal_id IS NOT OLD.terminal_id OR NEW.transaction_id IS NOT OLD.transaction_id
              OR NEW.case_id IS NOT OLD.case_id OR NEW.request_id IS NOT OLD.request_id OR NEW.evidence_id IS NOT OLD.evidence_id
              OR NEW.reference_sha IS NOT OLD.reference_sha OR NEW.created_at IS NOT OLD.created_at
              OR NEW.version<>OLD.version+1 OR NEW.updated_at<OLD.updated_at
              OR NOT ((OLD.state='READY' AND NEW.state='LEASED' AND NEW.attempts=OLD.attempts+1
                    AND NEW.updated_at>=OLD.next_attempt_at AND NEW.next_attempt_at=OLD.next_attempt_at)
                OR (OLD.state='LEASED' AND NEW.state IN ('READY','OBSERVED','MANUAL_REVIEW') AND NEW.attempts=OLD.attempts
                    AND ((NEW.state='READY' AND NEW.next_attempt_at>=NEW.updated_at+1000 AND NEW.next_attempt_at<=NEW.updated_at+20000)
                      OR (NEW.state<>'READY' AND NEW.next_attempt_at=OLD.next_attempt_at))
                    AND ((NEW.last_event IN ('READ_OBSERVED','RETRY','REVIEW') AND NEW.updated_at<OLD.lease_until)
                      OR (NEW.last_event='LEASE_EXPIRED' AND NEW.updated_at>=OLD.lease_until)
                      OR (NEW.last_event='EXHAUSTED' AND OLD.attempts=5))))
            BEGIN SELECT RAISE(ABORT,'Status outbox transition conflict'); END
        """
        const val NO_DELETE = """
            CREATE TRIGGER status_outbox_no_delete BEFORE DELETE ON status_read_outbox
            BEGIN SELECT RAISE(ABORT,'Status outbox cannot be deleted'); END
        """
        const val HISTORY_INSERT_GUARD = """
            CREATE TRIGGER status_outbox_history_insert BEFORE INSERT ON status_read_outbox_history
            WHEN EXISTS(SELECT 1 FROM status_read_outbox_history WHERE origin_hash=NEW.origin_hash AND actor_id=NEW.actor_id
                AND merchant_id=NEW.merchant_id AND store_id=NEW.store_id AND kind=NEW.kind AND intent_id=NEW.intent_id AND version=NEW.version)
              OR NOT EXISTS(SELECT 1 FROM status_read_outbox WHERE origin_hash=NEW.origin_hash AND actor_id=NEW.actor_id
                AND merchant_id=NEW.merchant_id AND store_id=NEW.store_id AND kind=NEW.kind AND intent_id=NEW.intent_id
                AND version=NEW.version AND state=NEW.state AND attempts=NEW.attempts AND last_event=NEW.event
                AND updated_at=NEW.occurred_at AND next_attempt_at=NEW.next_attempt_at)
            BEGIN SELECT RAISE(ABORT,'Status outbox history conflict'); END
        """
        const val HISTORY_NO_UPDATE = """
            CREATE TRIGGER status_outbox_history_no_update BEFORE UPDATE ON status_read_outbox_history
            BEGIN SELECT RAISE(ABORT,'Status outbox history immutable'); END
        """
        const val HISTORY_NO_DELETE = """
            CREATE TRIGGER status_outbox_history_no_delete BEFORE DELETE ON status_read_outbox_history
            BEGIN SELECT RAISE(ABORT,'Status outbox history immutable'); END
        """
        const val RECORD_INSERT = """
            CREATE TRIGGER status_outbox_record_insert AFTER INSERT ON status_read_outbox
            BEGIN INSERT INTO status_read_outbox_history VALUES(NEW.origin_hash,NEW.actor_id,NEW.merchant_id,NEW.store_id,
                NEW.kind,NEW.intent_id,NEW.version,NEW.state,NEW.attempts,NEW.last_event,NEW.updated_at,NEW.next_attempt_at); END
        """
        const val RECORD_UPDATE = """
            CREATE TRIGGER status_outbox_record_update AFTER UPDATE ON status_read_outbox
            BEGIN INSERT INTO status_read_outbox_history VALUES(NEW.origin_hash,NEW.actor_id,NEW.merchant_id,NEW.store_id,
                NEW.kind,NEW.intent_id,NEW.version,NEW.state,NEW.attempts,NEW.last_event,NEW.updated_at,NEW.next_attempt_at); END
        """
    }
}
