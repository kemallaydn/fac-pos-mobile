package com.facposmobile.recovery

import android.content.ContentValues
import android.content.Context
import android.database.DatabaseErrorHandler
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteException
import android.database.sqlite.SQLiteOpenHelper
import java.util.UUID

/**
 * Device-local metadata journal. Read-only bridge is separate. No bank call, sale
 * payload, amount, customer data, receipt or release/retry operation.
 * Any surviving row blocks a future acquiring integration until independently
 * authenticated reconciliation has been designed and implemented.
 */
internal class LocalSaleRecoveryJournal(context: Context) : SQLiteOpenHelper(
    context.applicationContext,
    "fac_pos_sale_recovery_v1.db",
    null,
    3,
    // Android's default corruption handler may delete a corrupt database.
    // Losing the only recovery record must never be an automatic remedy.
    DatabaseErrorHandler { _ -> throw SQLiteException("Recovery journal unreadable") },
) {
    enum class State { PREPARED, DISPATCHING, UNKNOWN }

    data class Scope(
        val originHash: String,
        val actorId: UUID,
        val merchantId: UUID,
        val storeId: UUID,
        val terminalId: UUID,
    ) {
        init { require(originHash.matches(Regex("[0-9a-f]{64}"))) }
        fun args(): Array<String> = arrayOf(originHash, actorId.toString(),
            merchantId.toString(), storeId.toString(), terminalId.toString())
    }

    data class Pending(
        val transactionId: UUID,
        val merchantId: UUID,
        val storeId: UUID,
        val terminalId: UUID,
        val state: State,
        val scope: Scope?, // null denotes unbound V1 history, never adopt it
    )

    override fun onConfigure(db: SQLiteDatabase) {
        super.onConfigure(db)
        db.execSQL("PRAGMA synchronous=FULL")
    }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(CREATE_TABLE)
        db.execSQL(IMMUTABLE_SCOPE_AND_STATE)
        db.execSQL(NO_DELETE)
        db.execSQL(NO_REPLACE)
        migrateV1ToV2(db)
        migrateV2ToV3(db)
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        if (oldVersion !in 1..2 || newVersion != 3) {
            throw SQLiteException("Unsupported recovery journal migration")
        }
        // SQLiteOpenHelper runs all schema changes in the version transaction.
        // V1 rows retain null bindings; no actor/origin may adopt them.
        if (oldVersion == 1) migrateV1ToV2(db)
        migrateV2ToV3(db)
    }

    private fun migrateV1ToV2(db: SQLiteDatabase) {
        db.execSQL(ADD_ORIGIN)
        db.execSQL(ADD_ACTOR)
        db.execSQL(REQUIRE_BINDING)
        db.execSQL(IMMUTABLE_BINDING)
        db.execSQL(NO_UNBOUND_TRANSITION)
    }

    private fun migrateV2ToV3(db: SQLiteDatabase) {
        db.execSQL(CREATE_HOLD_ARCHIVE)
        db.execSQL(HOLD_ARCHIVE_EXACT_SOURCE)
        db.execSQL(HOLD_ARCHIVE_NO_UPDATE)
        db.execSQL(HOLD_ARCHIVE_NO_DELETE)
    }

    override fun onDowngrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        throw SQLiteException("Recovery journal downgrade forbidden")
    }

    /** Native strong UUID; one unresolved operation for the entire device. */
    fun prepare(scope: Scope): Pending {
        val pending = Pending(UUID.randomUUID(), scope.merchantId, scope.storeId,
            scope.terminalId, State.PREPARED, scope)
        val db = writableDatabase
        db.beginTransaction()
        try {
            val values = ContentValues().apply {
                put("slot", 1)
                put("transaction_id", pending.transactionId.toString())
                put("merchant_id", scope.merchantId.toString())
                put("store_id", scope.storeId.toString())
                put("terminal_id", scope.terminalId.toString())
                put("state", State.PREPARED.name)
                put("origin_hash", scope.originHash)
                put("actor_id", scope.actorId.toString())
            }
            // No REPLACE / UPSERT: the surviving transaction must not be overwritten.
            db.insertOrThrow(TABLE, null, values)
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
        return pending
    }

    /** Future caller must persist this before any provider effect. */
    fun markDispatching(scope: Scope, transactionId: UUID) =
        transition(scope, transactionId, State.PREPARED, State.DISPATCHING)

    /** A lost response is unknown, not rejected. No operation clears this row. */
    fun markUnknown(scope: Scope, transactionId: UUID) =
        transition(scope, transactionId, State.DISPATCHING, State.UNKNOWN)

    /** Every returned row, including PREPARED, is a blocking recovery obligation. */
    fun pending(): Pending? {
        // Exceptions deliberately propagate; an unreadable DB is not empty.
        readableDatabase.query(
            TABLE,
            arrayOf("transaction_id", "merchant_id", "store_id", "terminal_id", "state", "origin_hash", "actor_id"),
            null, null, null, null, null,
        ).use { cursor ->
            if (!cursor.moveToFirst()) return null
            val merchant = parseUuid(cursor.getString(1))
            val store = parseUuid(cursor.getString(2))
            val terminal = parseUuid(cursor.getString(3))
            val origin = cursor.getString(5)
            val actor = cursor.getString(6)
            if ((origin == null) != (actor == null)) throw SQLiteException("Incomplete recovery binding")
            val scope = if (origin != null && actor != null) {
                Scope(origin, parseUuid(actor), merchant, store, terminal)
            } else null
            val result = Pending(parseUuid(cursor.getString(0)), merchant, store, terminal,
                State.valueOf(cursor.getString(4)), scope)
            if (cursor.moveToNext()) throw SQLiteException("Invalid recovery journal cardinality")
            return result
        }
    }

    /** An unbound or mismatched row is a blocking obligation, not an empty result. */
    fun pendingFor(scope: Scope): Pending? {
        val row = pending() ?: return null
        if (row.scope != scope) throw SQLiteException("Recovery scope unavailable")
        return row
    }

    /**
     * Copies one exact UNKNOWN obligation for local retention, never clears the
     * device-wide slot. Native-only, dormant; scope alone is not authorization.
     * No server decision, timestamp, payload or payment result is inferred.
     * Returns false only for an exact already archived snapshot.
     */
    fun archiveUnknown(scope: Scope, transactionId: UUID): Boolean {
        val db = writableDatabase
        db.beginTransaction()
        try {
            val pending = pendingFor(scope)
            if (pending == null || pending.transactionId != transactionId || pending.state != State.UNKNOWN) {
                throw SQLiteException("Recovery archive source unavailable")
            }
            val args = arrayOf(transactionId.toString()) + scope.args()
            val predicate = "transaction_id=? AND origin_hash=? AND actor_id=? AND merchant_id=? AND store_id=? AND terminal_id=? AND state='UNKNOWN'"
            val exists = db.query(ARCHIVE, arrayOf("transaction_id"), predicate, args, null, null, null)
                .use { cursor -> cursor.moveToFirst() }
            if (!exists) {
                val values = ContentValues().apply {
                    put("transaction_id", transactionId.toString())
                    put("origin_hash", scope.originHash)
                    put("actor_id", scope.actorId.toString())
                    put("merchant_id", scope.merchantId.toString())
                    put("store_id", scope.storeId.toString())
                    put("terminal_id", scope.terminalId.toString())
                    put("state", State.UNKNOWN.name)
                }
                db.insertOrThrow(ARCHIVE, null, values)
            }
            // Verify both the copied record and original blocking obligation.
            val verified = db.query(ARCHIVE, arrayOf("transaction_id"), predicate, args, null, null, null)
                .use { cursor -> cursor.moveToFirst() && !cursor.moveToNext() }
            if (!verified || pendingFor(scope) != pending) throw SQLiteException("Recovery archive not verified")
            db.setTransactionSuccessful()
            return !exists
        } finally {
            db.endTransaction()
        }
    }

    private fun transition(scope: Scope, transactionId: UUID, expected: State, next: State) {
        val db = writableDatabase
        db.beginTransaction()
        try {
            val changed = db.update(
                TABLE,
                ContentValues().apply { put("state", next.name) },
                "slot = 1 AND transaction_id = ? AND state = ? AND origin_hash = ? AND actor_id = ?" +
                    " AND merchant_id = ? AND store_id = ? AND terminal_id = ?",
                arrayOf(transactionId.toString(), expected.name) + scope.args(),
            )
            if (changed != 1) throw SQLiteException("Recovery state conflict")
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    private fun parseUuid(value: String): UUID {
        val id = UUID.fromString(value)
        if (id.toString() != value) throw SQLiteException("Invalid recovery identity")
        return id
    }

    private companion object {
        const val TABLE = "local_sale_recovery"
        const val ARCHIVE = "local_sale_hold_archive"
        const val CREATE_HOLD_ARCHIVE = """
            CREATE TABLE local_sale_hold_archive (
                transaction_id TEXT NOT NULL PRIMARY KEY CHECK (length(transaction_id)=36),
                origin_hash TEXT NOT NULL CHECK (length(origin_hash)=64 AND origin_hash NOT GLOB '*[^0-9a-f]*'),
                actor_id TEXT NOT NULL CHECK (length(actor_id)=36),
                merchant_id TEXT NOT NULL CHECK (length(merchant_id)=36),
                store_id TEXT NOT NULL CHECK (length(store_id)=36),
                terminal_id TEXT NOT NULL CHECK (length(terminal_id)=36),
                state TEXT NOT NULL CHECK (state='UNKNOWN')
            )
        """
        const val HOLD_ARCHIVE_EXACT_SOURCE = """
            CREATE TRIGGER local_sale_hold_archive_exact_source
            BEFORE INSERT ON local_sale_hold_archive
            WHEN EXISTS (SELECT 1 FROM local_sale_hold_archive WHERE transaction_id=NEW.transaction_id)
              OR NOT EXISTS (
                SELECT 1 FROM local_sale_recovery p
                WHERE p.slot=1 AND p.transaction_id=NEW.transaction_id
                  AND p.origin_hash=NEW.origin_hash AND p.actor_id=NEW.actor_id
                  AND p.merchant_id=NEW.merchant_id AND p.store_id=NEW.store_id
                  AND p.terminal_id=NEW.terminal_id AND p.state='UNKNOWN'
              )
            BEGIN
                SELECT RAISE(ABORT, 'Invalid hold archive source');
            END
        """
        const val HOLD_ARCHIVE_NO_UPDATE = """
            CREATE TRIGGER local_sale_hold_archive_no_update
            BEFORE UPDATE ON local_sale_hold_archive
            BEGIN
                SELECT RAISE(ABORT, 'Hold archive immutable');
            END
        """
        const val HOLD_ARCHIVE_NO_DELETE = """
            CREATE TRIGGER local_sale_hold_archive_no_delete
            BEFORE DELETE ON local_sale_hold_archive
            BEGIN
                SELECT RAISE(ABORT, 'Hold archive cannot be deleted');
            END
        """
        const val CREATE_TABLE = """
            CREATE TABLE local_sale_recovery (
                slot INTEGER NOT NULL PRIMARY KEY CHECK (slot = 1),
                transaction_id TEXT NOT NULL UNIQUE CHECK (length(transaction_id) = 36),
                merchant_id TEXT NOT NULL CHECK (length(merchant_id) = 36),
                store_id TEXT NOT NULL CHECK (length(store_id) = 36),
                terminal_id TEXT NOT NULL CHECK (length(terminal_id) = 36),
                state TEXT NOT NULL CHECK (state IN ('PREPARED', 'DISPATCHING', 'UNKNOWN'))
            )
        """
        const val IMMUTABLE_SCOPE_AND_STATE = """
            CREATE TRIGGER local_sale_recovery_transition
            BEFORE UPDATE ON local_sale_recovery
            WHEN NEW.slot IS NOT OLD.slot
              OR NEW.transaction_id IS NOT OLD.transaction_id
              OR NEW.merchant_id IS NOT OLD.merchant_id
              OR NEW.store_id IS NOT OLD.store_id
              OR NEW.terminal_id IS NOT OLD.terminal_id
              OR NOT (
                (OLD.state = 'PREPARED' AND NEW.state = 'DISPATCHING')
                OR (OLD.state = 'DISPATCHING' AND NEW.state = 'UNKNOWN')
              )
            BEGIN
                SELECT RAISE(ABORT, 'Invalid recovery transition');
            END
        """
        const val NO_REPLACE = """
            CREATE TRIGGER local_sale_recovery_no_replace
            BEFORE INSERT ON local_sale_recovery
            WHEN NEW.state <> 'PREPARED' OR EXISTS (SELECT 1 FROM local_sale_recovery)
            BEGIN
                SELECT RAISE(ABORT, 'Invalid recovery preparation');
            END
        """
        const val ADD_ORIGIN = """
            ALTER TABLE local_sale_recovery ADD COLUMN origin_hash TEXT
            CHECK (origin_hash IS NULL OR (length(origin_hash)=64 AND origin_hash NOT GLOB '*[^0-9a-f]*'))
        """
        const val ADD_ACTOR = """
            ALTER TABLE local_sale_recovery ADD COLUMN actor_id TEXT
            CHECK (actor_id IS NULL OR length(actor_id)=36)
        """
        const val REQUIRE_BINDING = """
            CREATE TRIGGER local_sale_recovery_require_binding
            BEFORE INSERT ON local_sale_recovery
            WHEN NEW.origin_hash IS NULL OR NEW.actor_id IS NULL
            BEGIN
                SELECT RAISE(ABORT, 'Recovery binding required');
            END
        """
        const val IMMUTABLE_BINDING = """
            CREATE TRIGGER local_sale_recovery_immutable_binding
            BEFORE UPDATE ON local_sale_recovery
            WHEN NEW.origin_hash IS NOT OLD.origin_hash OR NEW.actor_id IS NOT OLD.actor_id
            BEGIN
                SELECT RAISE(ABORT, 'Recovery binding immutable');
            END
        """
        const val NO_UNBOUND_TRANSITION = """
            CREATE TRIGGER local_sale_recovery_no_unbound_transition
            BEFORE UPDATE ON local_sale_recovery
            WHEN OLD.origin_hash IS NULL OR OLD.actor_id IS NULL
            BEGIN
                SELECT RAISE(ABORT, 'Unbound recovery requires manual review');
            END
        """
        const val NO_DELETE = """
            CREATE TRIGGER local_sale_recovery_no_delete
            BEFORE DELETE ON local_sale_recovery
            BEGIN
                SELECT RAISE(ABORT, 'Recovery record cannot be deleted');
            END
        """
    }
}
