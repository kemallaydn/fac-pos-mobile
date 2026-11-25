package com.facposmobile.recovery

import android.content.ContentValues
import android.content.Context
import android.database.DatabaseErrorHandler
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteException
import android.database.sqlite.SQLiteOpenHelper
import java.util.UUID

/**
 * Dormant local negative-decision recovery metadata, separate from sale/acquirer recovery.
 * No bridge, tokens, money, retry, or financial authority. Caller must derive the
 * origin hash from the validated canonical API origin and scope from verified session.
 */
internal class FinancialDecisionRecoveryJournal(context: Context) : SQLiteOpenHelper(
    context.applicationContext,
    "fac_pos_financial_decision_recovery_v1.db",
    null,
    1,
    DatabaseErrorHandler { _ -> throw SQLiteException("Decision recovery unreadable") },
) {
    data class Scope(val originHash: String, val actor: UUID, val merchant: UUID, val store: UUID) {
        init {
            require(originHash.matches(Regex("[0-9a-f]{64}")))
        }
        fun args(): Array<String> = arrayOf(originHash, actor.toString(), merchant.toString(), store.toString())
    }

    enum class Observation { REJECTED, APPROVED, EXPIRED }
    data class Pending(val requestId: UUID)

    override fun onConfigure(db: SQLiteDatabase) {
        super.onConfigure(db)
        db.execSQL("PRAGMA synchronous=FULL")
    }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(CREATE_TABLE)
        db.execSQL(UNIQUE_UNRESOLVED)
        db.execSQL(NO_REPLACE)
        db.execSQL(OBSERVATION_ONLY)
        db.execSQL(NO_DELETE)
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        throw SQLiteException("Decision recovery migration not implemented")
    }

    override fun onDowngrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        throw SQLiteException("Decision recovery downgrade forbidden")
    }

    /** Must commit before a future negative-decision HTTP POST. Never retries a POST. */
    fun prepare(scope: Scope, requestId: UUID) {
        val db = writableDatabase
        db.beginTransaction()
        try {
            db.insertOrThrow(TABLE, null, ContentValues().apply {
                put("origin_hash", scope.originHash)
                put("actor_id", scope.actor.toString())
                put("merchant_id", scope.merchant.toString())
                put("store_id", scope.store.toString())
                put("request_id", requestId.toString())
                put("state", "UNRESOLVED")
            })
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    /** No cross-user or cross-origin reads. Unreadable storage is not an empty journal. */
    fun pending(scope: Scope): Pending? {
        readableDatabase.query(
            TABLE, arrayOf("request_id"), "$SCOPE AND state = 'UNRESOLVED'",
            scope.args(), null, null, null,
        ).use { cursor ->
            if (!cursor.moveToFirst()) return null
            val raw = cursor.getString(0)
            val id = UUID.fromString(raw)
            if (id.toString() != raw || cursor.moveToNext()) {
                throw SQLiteException("Invalid decision recovery identity or cardinality")
            }
            return Pending(id)
        }
    }

    /**
     * Record a terminal local observation only after a future independently verified
     * exact-scope GET. PENDING, timeout, HTTP error or missing row never resolve it.
     * This method is not an authorization or provider evidence boundary.
     */
    fun observe(scope: Scope, requestId: UUID, observation: Observation) {
        val db = writableDatabase
        db.beginTransaction()
        try {
            val changed = db.update(
                TABLE, ContentValues().apply { put("state", observation.name) },
                "$SCOPE AND request_id = ? AND state = 'UNRESOLVED'",
                scope.args() + requestId.toString(),
            )
            if (changed != 1) throw SQLiteException("Decision recovery conflict")
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    private companion object {
        const val TABLE = "financial_decision_recovery"
        const val SCOPE = "origin_hash = ? AND actor_id = ? AND merchant_id = ? AND store_id = ?"
        const val CREATE_TABLE = """
            CREATE TABLE financial_decision_recovery (
                origin_hash TEXT NOT NULL CHECK (length(origin_hash)=64 AND origin_hash NOT GLOB '*[^0-9a-f]*'),
                actor_id TEXT NOT NULL CHECK (length(actor_id)=36),
                merchant_id TEXT NOT NULL CHECK (length(merchant_id)=36),
                store_id TEXT NOT NULL CHECK (length(store_id)=36),
                request_id TEXT NOT NULL CHECK (length(request_id)=36),
                state TEXT NOT NULL CHECK (state IN ('UNRESOLVED','REJECTED','APPROVED','EXPIRED')),
                PRIMARY KEY(origin_hash,actor_id,merchant_id,store_id,request_id)
            )
        """
        const val UNIQUE_UNRESOLVED = """
            CREATE UNIQUE INDEX financial_decision_one_unresolved
            ON financial_decision_recovery(origin_hash,actor_id,merchant_id,store_id)
            WHERE state='UNRESOLVED'
        """
        const val NO_REPLACE = """
            CREATE TRIGGER financial_decision_no_replace
            BEFORE INSERT ON financial_decision_recovery
            WHEN NEW.state <> 'UNRESOLVED' OR EXISTS (
                SELECT 1 FROM financial_decision_recovery
                WHERE origin_hash=NEW.origin_hash AND actor_id=NEW.actor_id
                AND merchant_id=NEW.merchant_id AND store_id=NEW.store_id
                AND (request_id=NEW.request_id OR state='UNRESOLVED')
            )
            BEGIN
                SELECT RAISE(ABORT,'Invalid decision recovery preparation');
            END
        """
        const val OBSERVATION_ONLY = """
            CREATE TRIGGER financial_decision_observation_only
            BEFORE UPDATE ON financial_decision_recovery
            WHEN NEW.origin_hash IS NOT OLD.origin_hash OR NEW.actor_id IS NOT OLD.actor_id
              OR NEW.merchant_id IS NOT OLD.merchant_id OR NEW.store_id IS NOT OLD.store_id
              OR NEW.request_id IS NOT OLD.request_id OR OLD.state <> 'UNRESOLVED'
              OR NEW.state NOT IN ('REJECTED','APPROVED','EXPIRED')
            BEGIN
                SELECT RAISE(ABORT,'Invalid decision observation');
            END
        """
        const val NO_DELETE = """
            CREATE TRIGGER financial_decision_no_delete
            BEFORE DELETE ON financial_decision_recovery
            BEGIN
                SELECT RAISE(ABORT,'Decision recovery history cannot be deleted');
            END
        """
    }
}
