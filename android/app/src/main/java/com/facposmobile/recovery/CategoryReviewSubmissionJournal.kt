package com.facposmobile.recovery

import android.content.ContentValues
import android.content.Context
import android.database.DatabaseErrorHandler
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteException
import android.database.sqlite.SQLiteOpenHelper
import java.util.UUID

/**
 * Dormant native category review evidence journal. No React Native bridge,
 * network operation, category approval, stock or financial authority.
 * A future coordinator must authenticate the original actor and exact scope.
 */
internal class CategoryReviewSubmissionJournal(context: Context) : SQLiteOpenHelper(
    context.applicationContext, "fac_pos_category_review_submission_v1.db", null, 1,
    DatabaseErrorHandler { _ -> throw SQLiteException("Category review journal unreadable") },
) {
    data class Scope(val originHash: String, val actor: UUID, val merchant: UUID, val store: UUID) {
        init { require(originHash.matches(Regex("[0-9a-f]{64}"))) }
        fun args(): Array<String> = arrayOf(originHash, actor.toString(), merchant.toString(), store.toString())
    }
    enum class Decision { READY_FOR_FURTHER_VERIFICATION, NEEDS_REVISION }
    data class Target(val category: UUID, val expectedVersion: Long, val decision: Decision) {
        init { require(expectedVersion in 0L..999999999999L) }
        fun args(): Array<String> = arrayOf(category.toString(), expectedVersion.toString(), decision.name)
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
        throw SQLiteException("Category review migration not implemented")
    }
    override fun onDowngrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        throw SQLiteException("Category review downgrade forbidden")
    }

    /** Generate once and commit before a future explicit submission. Never resend here. */
    fun prepare(scope: Scope, target: Target): Pending {
        val request = UUID.randomUUID()
        val db = writableDatabase
        db.beginTransaction()
        try {
            db.insertOrThrow(TABLE, null, ContentValues().apply {
                put("origin_hash", scope.originHash)
                put("actor_id", scope.actor.toString())
                put("merchant_id", scope.merchant.toString())
                put("store_id", scope.store.toString())
                put("category_id", target.category.toString())
                put("expected_version", target.expectedVersion)
                put("decision", target.decision.name)
                put("request_id", request.toString())
                put("state", "UNRESOLVED")
            })
            db.setTransactionSuccessful()
        } finally { db.endTransaction() }
        val expected = Pending(target, request)
        if (pending(scope) != expected) throw SQLiteException("Category review preparation not verified")
        return expected
    }

    /** Restore only the original exact scope. A different store cannot adopt the intent. */
    fun pending(scope: Scope): Pending? {
        readableDatabase.query(TABLE,
            arrayOf("category_id", "expected_version", "decision", "request_id"),
            "$SCOPE AND state='UNRESOLVED'", scope.args(), null, null, null,
        ).use { cursor ->
            if (!cursor.moveToFirst()) return null
            fun id(index: Int): UUID {
                val raw = cursor.getString(index)
                val parsed = UUID.fromString(raw)
                if (parsed.toString() != raw) throw SQLiteException("Category review identity invalid")
                return parsed
            }
            val result = Pending(Target(id(0), cursor.getLong(1),
                Decision.valueOf(cursor.getString(2))), id(3))
            if (result.requestId.version() != 4 || result.requestId.variant() != 2) {
                throw SQLiteException("Category review request identity invalid")
            }
            if (cursor.moveToNext()) throw SQLiteException("Multiple category review obligations")
            return result
        }
    }

    /**
     * Future authenticated coordinator ONLY, after exact matching server
     * review evidence for the original scope, request, version+1 and decision.
     * Absence, timeout, denial and an unrelated receipt cannot resolve it.
     * OBSERVED is not approved/published and never authorizes checkout.
     */
    fun observe(scope: Scope, prepared: Pending) {
        val db = writableDatabase
        db.beginTransaction()
        try {
            val changed = db.update(TABLE, ContentValues().apply { put("state", "OBSERVED") },
                "$SCOPE AND category_id=? AND expected_version=? AND decision=? AND request_id=? AND state='UNRESOLVED'",
                scope.args() + prepared.target.args() + prepared.requestId.toString())
            if (changed != 1) throw SQLiteException("Category review observation conflict")
            db.setTransactionSuccessful()
        } finally { db.endTransaction() }
    }

    private companion object {
        const val TABLE = "category_review_submission"
        const val SCOPE = "origin_hash=? AND actor_id=? AND merchant_id=? AND store_id=?"
        const val CREATE_TABLE = """
            CREATE TABLE category_review_submission (
                origin_hash TEXT NOT NULL CHECK(length(origin_hash)=64 AND origin_hash NOT GLOB '*[^0-9a-f]*'),
                actor_id TEXT NOT NULL CHECK(length(actor_id)=36),
                merchant_id TEXT NOT NULL CHECK(length(merchant_id)=36),
                store_id TEXT NOT NULL CHECK(length(store_id)=36),
                category_id TEXT NOT NULL CHECK(length(category_id)=36),
                expected_version INTEGER NOT NULL CHECK(typeof(expected_version)='integer' AND expected_version BETWEEN 0 AND 999999999999),
                decision TEXT NOT NULL CHECK(decision IN ('READY_FOR_FURTHER_VERIFICATION','NEEDS_REVISION')),
                request_id TEXT NOT NULL CHECK(length(request_id)=36 AND substr(request_id,15,1)='4' AND substr(request_id,20,1) IN ('8','9','a','b')) PRIMARY KEY,
                state TEXT NOT NULL CHECK(state IN ('UNRESOLVED','OBSERVED')),
                UNIQUE(origin_hash,actor_id,merchant_id,category_id,expected_version)
            )
        """
        const val ONE_PENDING = """
            CREATE UNIQUE INDEX category_review_one_pending
            ON category_review_submission(origin_hash,actor_id,merchant_id) WHERE state='UNRESOLVED'
        """
        const val NO_REPLACE = """
            CREATE TRIGGER category_review_no_replace BEFORE INSERT ON category_review_submission
            WHEN NEW.state <> 'UNRESOLVED' OR EXISTS (
                SELECT 1 FROM category_review_submission WHERE request_id=NEW.request_id OR (
                    origin_hash=NEW.origin_hash AND actor_id=NEW.actor_id AND merchant_id=NEW.merchant_id
                    AND (state='UNRESOLVED' OR (category_id=NEW.category_id AND expected_version=NEW.expected_version))))
            BEGIN SELECT RAISE(ABORT,'Category review preparation conflict'); END
        """
        const val OBSERVATION_ONLY = """
            CREATE TRIGGER category_review_observation_only BEFORE UPDATE ON category_review_submission
            WHEN OLD.state <> 'UNRESOLVED' OR NEW.state <> 'OBSERVED'
                OR NEW.origin_hash IS NOT OLD.origin_hash OR NEW.actor_id IS NOT OLD.actor_id
                OR NEW.merchant_id IS NOT OLD.merchant_id OR NEW.store_id IS NOT OLD.store_id
                OR NEW.category_id IS NOT OLD.category_id OR NEW.expected_version IS NOT OLD.expected_version
                OR NEW.decision IS NOT OLD.decision OR NEW.request_id IS NOT OLD.request_id
            BEGIN SELECT RAISE(ABORT,'Category review observation conflict'); END
        """
        const val NO_DELETE = """
            CREATE TRIGGER category_review_no_delete BEFORE DELETE ON category_review_submission
            BEGIN SELECT RAISE(ABORT,'Category review history cannot be deleted'); END
        """
    }
}
