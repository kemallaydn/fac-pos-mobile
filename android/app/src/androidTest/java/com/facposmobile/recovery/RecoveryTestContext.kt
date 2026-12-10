package com.facposmobile.recovery

import android.content.Context
import android.content.ContextWrapper
import android.database.DatabaseErrorHandler
import android.database.sqlite.SQLiteDatabase
import java.io.File
import java.util.UUID

/** Test-only file namespace: never opens or deletes the register's real journals. */
internal class RecoveryTestContext(base: Context, private val prefix: String) : ContextWrapper(base) {
    init { require(prefix.matches(Regex("pos_test_[a-z0-9_]+_"))) }

    override fun getApplicationContext(): Context = this

    private fun testName(name: String): String {
        require(name in DATABASES)
        return prefix + name
    }

    override fun getDatabasePath(name: String): File = baseContext.getDatabasePath(testName(name))

    override fun openOrCreateDatabase(name: String, mode: Int, factory: SQLiteDatabase.CursorFactory?): SQLiteDatabase =
        baseContext.openOrCreateDatabase(testName(name), mode, factory)

    override fun openOrCreateDatabase(name: String, mode: Int, factory: SQLiteDatabase.CursorFactory?,
                                      errorHandler: DatabaseErrorHandler?): SQLiteDatabase =
        baseContext.openOrCreateDatabase(testName(name), mode, factory, errorHandler)

    override fun deleteDatabase(name: String): Boolean = baseContext.deleteDatabase(testName(name))

    fun assertFresh() {
        check(DATABASES.none { getDatabasePath(it).exists() }) { "Test fixture already exists" }
    }

    fun cleanup() { DATABASES.forEach { deleteDatabase(it) } }

    companion object {
        const val HOLD_DB = "fac_pos_hold_review_submission_v1.db"
        const val SALE_DB = "fac_pos_sale_recovery_v1.db"
        const val DECISION_DB = "fac_pos_financial_decision_recovery_v1.db"
        const val OUTBOX_DB = "fac_pos_status_read_outbox_v1.db"
        const val CATEGORY_DB = "fac_pos_category_review_submission_v1.db"
        private val DATABASES = listOf(HOLD_DB, SALE_DB, DECISION_DB, OUTBOX_DB, CATEGORY_DB)
    }
}

internal object RecoveryFixtures {
    val origin = "a".repeat(64)
    fun id(number: Int): UUID = UUID.fromString("00000000-0000-4000-8000-${number.toString().padStart(12, '0')}")
    val holdScope = HoldReviewSubmissionJournal.Scope(origin, id(1), id(2), id(3))
    val holdTarget = HoldReviewSubmissionJournal.Target(id(4), id(5), id(6), id(7))
    val saleScope = LocalSaleRecoveryJournal.Scope(origin, id(1), id(2), id(3), id(4))
    val decisionScope = FinancialDecisionRecoveryJournal.Scope(origin, id(1), id(2), id(3))
    val outboxScope = StatusReadOutboxJournal.Scope(origin, id(1), id(2), id(3))
    val outboxTarget = StatusReadOutboxJournal.Target(StatusReadOutboxJournal.Kind.SALE_STATUS, id(4), id(5))
}
