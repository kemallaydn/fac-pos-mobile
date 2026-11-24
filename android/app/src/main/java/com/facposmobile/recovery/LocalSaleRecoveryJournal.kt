package com.facposmobile.recovery

import android.content.ContentValues
import android.content.Context
import android.database.DatabaseErrorHandler
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteException
import android.database.sqlite.SQLiteOpenHelper
import java.util.UUID

/**
 * Dormant, device-local metadata journal. No React bridge, bank call, sale
 * payload, amount, customer data, receipt or release/retry operation.
 * Any surviving row blocks a future acquiring integration until independently
 * authenticated reconciliation has been designed and implemented.
 */
internal class LocalSaleRecoveryJournal(context: Context) : SQLiteOpenHelper(
    context.applicationContext,
    "fac_pos_sale_recovery_v1.db",
    null,
    1,
    // Android's default corruption handler may delete a corrupt database.
    // Losing the only recovery record must never be an automatic remedy.
    DatabaseErrorHandler { _ -> throw SQLiteException("Recovery journal unreadable") },
) {
    enum class State { PREPARED, DISPATCHING, UNKNOWN }

    data class Pending(
        val transactionId: UUID,
        val merchantId: UUID,
        val storeId: UUID,
        val terminalId: UUID,
        val state: State,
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
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        throw SQLiteException("Recovery journal migration not implemented")
    }

    override fun onDowngrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        throw SQLiteException("Recovery journal downgrade forbidden")
    }

    /** Native strong UUID; one unresolved operation for the entire device. */
    fun prepare(merchantId: UUID, storeId: UUID, terminalId: UUID): Pending {
        val pending = Pending(UUID.randomUUID(), merchantId, storeId, terminalId, State.PREPARED)
        val db = writableDatabase
        db.beginTransaction()
        try {
            val values = ContentValues().apply {
                put("slot", 1)
                put("transaction_id", pending.transactionId.toString())
                put("merchant_id", merchantId.toString())
                put("store_id", storeId.toString())
                put("terminal_id", terminalId.toString())
                put("state", State.PREPARED.name)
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
    fun markDispatching(transactionId: UUID) =
        transition(transactionId, State.PREPARED, State.DISPATCHING)

    /** A lost response is unknown, not rejected. No operation clears this row. */
    fun markUnknown(transactionId: UUID) =
        transition(transactionId, State.DISPATCHING, State.UNKNOWN)

    /** Every returned row, including PREPARED, is a blocking recovery obligation. */
    fun pending(): Pending? {
        // Exceptions deliberately propagate; an unreadable DB is not empty.
        readableDatabase.query(
            TABLE,
            arrayOf("transaction_id", "merchant_id", "store_id", "terminal_id", "state"),
            null, null, null, null, null,
        ).use { cursor ->
            if (!cursor.moveToFirst()) return null
            val result = Pending(
                parseUuid(cursor.getString(0)),
                parseUuid(cursor.getString(1)),
                parseUuid(cursor.getString(2)),
                parseUuid(cursor.getString(3)),
                State.valueOf(cursor.getString(4)),
            )
            if (cursor.moveToNext()) throw SQLiteException("Invalid recovery journal cardinality")
            return result
        }
    }

    private fun transition(transactionId: UUID, expected: State, next: State) {
        val db = writableDatabase
        db.beginTransaction()
        try {
            val changed = db.update(
                TABLE,
                ContentValues().apply { put("state", next.name) },
                "slot = 1 AND transaction_id = ? AND state = ?",
                arrayOf(transactionId.toString(), expected.name),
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
        const val NO_DELETE = """
            CREATE TRIGGER local_sale_recovery_no_delete
            BEFORE DELETE ON local_sale_recovery
            BEGIN
                SELECT RAISE(ABORT, 'Recovery record cannot be deleted');
            END
        """
    }
}
