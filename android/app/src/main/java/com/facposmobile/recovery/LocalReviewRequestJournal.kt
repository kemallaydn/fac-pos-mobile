package com.facposmobile.recovery

import android.content.ContentValues
import android.content.Context
import android.database.DatabaseErrorHandler
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteException
import android.database.sqlite.SQLiteOpenHelper
import java.util.UUID

/** Dormant metadata-only journal. Not an authorization, payment or release boundary. */
internal class LocalReviewRequestJournal(context: Context) : SQLiteOpenHelper(
    context.applicationContext, "fac_pos_review_request_v1.db", null, 1,
    DatabaseErrorHandler { _ -> throw SQLiteException("Review request journal unreadable") },
) {
    data class Scope(val sale: LocalSaleRecoveryJournal.Scope, val transactionId: UUID, val caseId: UUID)
    data class Prepared(val scope: Scope, val evidenceId: UUID, val requestId: UUID)

    override fun onConfigure(db: SQLiteDatabase) {
        super.onConfigure(db)
        db.execSQL("PRAGMA synchronous=FULL")
    }
    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(CREATE_TABLE)
        db.execSQL(NO_REPLACE)
        db.execSQL(NO_UPDATE)
        db.execSQL(NO_DELETE)
    }
    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        throw SQLiteException("Unsupported review request migration")
    }
    override fun onDowngrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        throw SQLiteException("Review request downgrade forbidden")
    }

    fun pending(scope: Scope): Prepared? = read(readableDatabase, scope)

    private fun read(db: SQLiteDatabase, scope: Scope): Prepared? {
        db.query(TABLE, arrayOf("origin_hash","actor_id","merchant_id","store_id","terminal_id",
            "transaction_id","case_id","evidence_id","request_id"), null,null,null,null,null).use { cursor ->
            if (!cursor.moveToFirst()) return null
            val stored = Scope(LocalSaleRecoveryJournal.Scope(cursor.getString(0), uuid(cursor.getString(1)),
                uuid(cursor.getString(2)), uuid(cursor.getString(3)), uuid(cursor.getString(4))),
                uuid(cursor.getString(5)), uuid(cursor.getString(6)))
            if (stored != scope) throw SQLiteException("Review request scope unavailable")
            val result = Prepared(stored, uuid(cursor.getString(7)), uuid(cursor.getString(8)))
            if (cursor.moveToNext()) throw SQLiteException("Invalid request journal cardinality")
            return result
        }
    }

    fun prepare(scope: Scope, evidenceId: UUID): Prepared {
        val db = writableDatabase
        val prepared = Prepared(scope,evidenceId,UUID.randomUUID())
        db.beginTransaction()
        try {
            if (read(db,scope) != null) throw SQLiteException("Existing review request")
            val values = ContentValues().apply {
                put("slot",1)
                put("origin_hash",scope.sale.originHash)
                put("actor_id",scope.sale.actorId.toString())
                put("merchant_id",scope.sale.merchantId.toString())
                put("store_id",scope.sale.storeId.toString())
                put("terminal_id",scope.sale.terminalId.toString())
                put("transaction_id",scope.transactionId.toString())
                put("case_id",scope.caseId.toString())
                put("evidence_id",evidenceId.toString())
                put("request_id",prepared.requestId.toString())
            }
            db.insertOrThrow(TABLE,null,values)
            if (read(db,scope) != prepared) throw SQLiteException("Review request not verified")
            db.setTransactionSuccessful()
        } finally { db.endTransaction() }
        if (pending(scope) != prepared) throw SQLiteException("Review request commit not verified")
        return prepared
    }

    private fun uuid(value: String): UUID {
        val id = UUID.fromString(value)
        if (id.toString() != value) throw SQLiteException("Invalid review request identity")
        return id
    }

    private companion object {
        const val TABLE = "local_review_request"
        const val CREATE_TABLE = """
            CREATE TABLE local_review_request (
                slot INTEGER NOT NULL PRIMARY KEY CHECK (slot=1),
                origin_hash TEXT NOT NULL CHECK (length(origin_hash)=64 AND origin_hash NOT GLOB '*[^0-9a-f]*'),
                actor_id TEXT NOT NULL CHECK (length(actor_id)=36),
                merchant_id TEXT NOT NULL CHECK (length(merchant_id)=36),
                store_id TEXT NOT NULL CHECK (length(store_id)=36),
                terminal_id TEXT NOT NULL CHECK (length(terminal_id)=36),
                transaction_id TEXT NOT NULL CHECK (length(transaction_id)=36),
                case_id TEXT NOT NULL CHECK (length(case_id)=36),
                evidence_id TEXT NOT NULL CHECK (length(evidence_id)=36),
                request_id TEXT NOT NULL UNIQUE CHECK (length(request_id)=36)
            )
        """
        const val NO_REPLACE = """
            CREATE TRIGGER local_review_request_no_replace
            BEFORE INSERT ON local_review_request
            WHEN EXISTS (SELECT 1 FROM local_review_request)
            BEGIN
                SELECT RAISE(ABORT, 'Review request already prepared');
            END
        """
        const val NO_UPDATE = """
            CREATE TRIGGER local_review_request_no_update
            BEFORE UPDATE ON local_review_request
            BEGIN
                SELECT RAISE(ABORT, 'Review request immutable');
            END
        """
        const val NO_DELETE = """
            CREATE TRIGGER local_review_request_no_delete
            BEFORE DELETE ON local_review_request
            BEGIN
                SELECT RAISE(ABORT, 'Review request cannot be deleted');
            END
        """
    }
}
