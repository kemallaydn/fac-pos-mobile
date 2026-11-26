package com.facposmobile.recovery

import android.content.ContentValues
import android.content.Context
import android.database.DatabaseErrorHandler
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteException
import android.database.sqlite.SQLiteOpenHelper
import java.util.UUID

/**
 * Dormant, native-only HOLD request identity journal. No RN bridge or network
 * caller. Local observations cannot release a sale or authorize money movement.
 */
internal class HoldReviewSubmissionJournal(context: Context) : SQLiteOpenHelper(
    context.applicationContext, "fac_pos_hold_review_submission_v1.db", null, 1,
    DatabaseErrorHandler { _ -> throw SQLiteException("HOLD recovery unreadable") },
) {
    data class Scope(val originHash: String, val actor: UUID, val merchant: UUID, val store: UUID) {
        init { require(originHash.matches(Regex("[0-9a-f]{64}"))) }
        fun args(): Array<String> = arrayOf(originHash, actor.toString(), merchant.toString(), store.toString())
    }
    data class Target(val terminal: UUID, val transaction: UUID, val caseId: UUID, val evidence: UUID) {
        fun args(): Array<String> = arrayOf(terminal.toString(), transaction.toString(), caseId.toString(), evidence.toString())
    }
    data class Pending(val target: Target, val requestId: UUID)

    override fun onConfigure(db: SQLiteDatabase) {
        super.onConfigure(db)
        db.execSQL("PRAGMA synchronous=FULL")
    }
    override fun onCreate(db: SQLiteDatabase) {
        listOf(CREATE_TABLE, ONE_PENDING, NO_REPLACE, OBSERVATION_ONLY, NO_DELETE).forEach { db.execSQL(it) }
    }
    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        throw SQLiteException("HOLD recovery migration not implemented")
    }
    override fun onDowngrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        throw SQLiteException("HOLD recovery downgrade forbidden")
    }

    /** Native UUID, committed before any future submission. A duplicate is not a retry. */
    fun prepare(scope: Scope, target: Target): Pending {
        val id = UUID.randomUUID()
        val db = writableDatabase
        db.beginTransaction()
        try {
            db.insertOrThrow(TABLE, null, ContentValues().apply {
                put("origin_hash", scope.originHash)
                put("actor_id", scope.actor.toString())
                put("merchant_id", scope.merchant.toString())
                put("store_id", scope.store.toString())
                put("terminal_id", target.terminal.toString())
                put("transaction_id", target.transaction.toString())
                put("case_id", target.caseId.toString())
                put("evidence_id", target.evidence.toString())
                put("request_id", id.toString())
                put("state", "UNRESOLVED")
            })
            db.setTransactionSuccessful()
        } finally { db.endTransaction() }
        val expected = Pending(target, id)
        if (pending(scope) != expected) throw SQLiteException("HOLD preparation not verified")
        return expected
    }

    /** A new process can recover the complete target under the original store/actor/origin. */
    fun pending(scope: Scope): Pending? {
        readableDatabase.query(TABLE,
            arrayOf("terminal_id", "transaction_id", "case_id", "evidence_id", "request_id"),
            "$SCOPE AND state='UNRESOLVED'", scope.args(), null, null, null,
        ).use { cursor ->
            if (!cursor.moveToFirst()) return null
            fun id(index: Int): UUID {
                val raw = cursor.getString(index)
                val parsed = UUID.fromString(raw)
                if (parsed.toString() != raw) throw SQLiteException("HOLD recovery identity invalid")
                return parsed
            }
            val result = Pending(Target(id(0), id(1), id(2), id(3)), id(4))
            if (cursor.moveToNext()) throw SQLiteException("Multiple HOLD obligations")
            return result
        }
    }

    /**
     * Future trusted coordinator ONLY: exact authenticated GET confirmed own
     * request and evidence. A POST receipt, 404, timeout, or foreign row is insufficient.
     * OBSERVED means submission exists, not that a decision or payment is complete.
     */
    fun observe(scope: Scope, prepared: Pending) {
        val db = writableDatabase
        db.beginTransaction()
        try {
            val changed = db.update(TABLE, ContentValues().apply { put("state", "OBSERVED") },
                "$SCOPE AND terminal_id=? AND transaction_id=? AND case_id=? AND evidence_id=? AND request_id=? AND state='UNRESOLVED'",
                scope.args() + prepared.target.args() + prepared.requestId.toString())
            if (changed != 1) throw SQLiteException("HOLD recovery conflict")
            db.setTransactionSuccessful()
        } finally { db.endTransaction() }
    }

    private companion object {
        const val TABLE = "hold_review_submission"
        const val SCOPE = "origin_hash=? AND actor_id=? AND merchant_id=? AND store_id=?"
        const val CREATE_TABLE = """
            CREATE TABLE hold_review_submission (
                origin_hash TEXT NOT NULL CHECK(length(origin_hash)=64 AND origin_hash NOT GLOB '*[^0-9a-f]*'),
                actor_id TEXT NOT NULL CHECK(length(actor_id)=36),
                merchant_id TEXT NOT NULL CHECK(length(merchant_id)=36),
                store_id TEXT NOT NULL CHECK(length(store_id)=36),
                terminal_id TEXT NOT NULL CHECK(length(terminal_id)=36),
                transaction_id TEXT NOT NULL CHECK(length(transaction_id)=36),
                case_id TEXT NOT NULL CHECK(length(case_id)=36),
                evidence_id TEXT NOT NULL CHECK(length(evidence_id)=36),
                request_id TEXT NOT NULL CHECK(length(request_id)=36) PRIMARY KEY,
                state TEXT NOT NULL CHECK(state IN ('UNRESOLVED','OBSERVED')),
                UNIQUE(origin_hash,actor_id,merchant_id,store_id,evidence_id)
            )
        """
        const val ONE_PENDING = """
            CREATE UNIQUE INDEX hold_review_one_pending
            ON hold_review_submission(origin_hash,actor_id,merchant_id,store_id) WHERE state='UNRESOLVED'
        """
        const val NO_REPLACE = """
            CREATE TRIGGER hold_review_no_replace BEFORE INSERT ON hold_review_submission
            WHEN NEW.state <> 'UNRESOLVED' OR EXISTS (
                SELECT 1 FROM hold_review_submission WHERE request_id=NEW.request_id OR (
                    origin_hash=NEW.origin_hash AND actor_id=NEW.actor_id AND merchant_id=NEW.merchant_id
                    AND store_id=NEW.store_id AND (state='UNRESOLVED' OR evidence_id=NEW.evidence_id)))
            BEGIN SELECT RAISE(ABORT,'HOLD preparation conflict'); END
        """
        const val OBSERVATION_ONLY = """
            CREATE TRIGGER hold_review_observation_only BEFORE UPDATE ON hold_review_submission
            WHEN OLD.state <> 'UNRESOLVED' OR NEW.state <> 'OBSERVED'
                OR NEW.origin_hash IS NOT OLD.origin_hash OR NEW.actor_id IS NOT OLD.actor_id
                OR NEW.merchant_id IS NOT OLD.merchant_id OR NEW.store_id IS NOT OLD.store_id
                OR NEW.terminal_id IS NOT OLD.terminal_id OR NEW.transaction_id IS NOT OLD.transaction_id
                OR NEW.case_id IS NOT OLD.case_id OR NEW.evidence_id IS NOT OLD.evidence_id
                OR NEW.request_id IS NOT OLD.request_id
            BEGIN SELECT RAISE(ABORT,'HOLD observation conflict'); END
        """
        const val NO_DELETE = """
            CREATE TRIGGER hold_review_no_delete BEFORE DELETE ON hold_review_submission
            BEGIN SELECT RAISE(ABORT,'HOLD history cannot be deleted'); END
        """
    }
}
