package com.facposmobile.recovery

import android.content.Context
import android.database.sqlite.SQLiteException
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.util.UUID
import java.util.concurrent.Callable
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import org.json.JSONArray
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class RecoveryJournalInstrumentedTest {
    private lateinit var context: RecoveryTestContext

    @Before fun isolateFiles() {
        context = RecoveryTestContext(InstrumentationRegistry.getInstrumentation().targetContext,
            "pos_test_${UUID.randomUUID().toString().replace("-", "")}_")
        context.assertFresh()
    }

    @After fun removeOnlyTestFiles() { context.cleanup() }

    @Test fun holdRequestSurvivesReopenAndWrongObservationCannotClearIt() {
        val scope = RecoveryFixtures.holdScope
        val target = RecoveryFixtures.holdTarget
        val prepared = HoldReviewSubmissionJournal(context).use { it.prepare(scope, target) }
        HoldReviewSubmissionJournal(context).use { journal ->
            assertEquals(prepared, journal.pending(scope))
            assertNull(journal.pending(scope.copy(actor = RecoveryFixtures.id(90))))
            assertThrows(SQLiteException::class.java) {
                journal.observe(scope, prepared.copy(target = target.copy(evidence = RecoveryFixtures.id(91))))
            }
            assertEquals(prepared, journal.pending(scope))
            assertThrows(SQLiteException::class.java) { journal.prepare(scope, target) }
            journal.observe(scope, prepared)
            assertNull(journal.pending(scope))
            // Observed history still prevents the same evidence from being submitted again.
            assertThrows(SQLiteException::class.java) { journal.prepare(scope, target) }
            assertThrows(SQLiteException::class.java) {
                journal.writableDatabase.delete("hold_review_submission", null, null)
            }
        }
    }

    @Test fun separateNativeInstancesCannotPrepareTwoRequestsInOneScope() {
        val start = CountDownLatch(1)
        val executor = Executors.newFixedThreadPool(2)
        try {
            val requests = (0..1).map { index -> executor.submit(Callable {
                check(start.await(10, TimeUnit.SECONDS))
                HoldReviewSubmissionJournal(context).use { journal ->
                    try {
                        journal.prepare(RecoveryFixtures.holdScope,
                            RecoveryFixtures.holdTarget.copy(evidence = RecoveryFixtures.id(20 + index)))
                    } catch (_: SQLiteException) { null }
                }
            }) }
            start.countDown()
            val results = requests.map { it.get(20, TimeUnit.SECONDS) }
            assertEquals(1, results.count { it != null })
            HoldReviewSubmissionJournal(context).use {
                assertEquals(results.single { it != null }, it.pending(RecoveryFixtures.holdScope))
            }
        } finally {
            executor.shutdownNow()
            assertTrue(executor.awaitTermination(10, TimeUnit.SECONDS))
        }
    }

    @Test fun saleUnknownStateSurvivesReopenAndRejectsResetOrForeignScope() {
        val scope = RecoveryFixtures.saleScope
        val prepared = LocalSaleRecoveryJournal(context).use { it.prepare(scope) }
        LocalSaleRecoveryJournal(context).use { journal ->
            assertEquals(prepared, journal.pendingFor(scope))
            assertThrows(SQLiteException::class.java) { journal.pendingFor(scope.copy(actorId = RecoveryFixtures.id(90))) }
            assertThrows(SQLiteException::class.java) { journal.prepare(scope) }
            journal.markDispatching(scope, prepared.transactionId)
            journal.markUnknown(scope, prepared.transactionId)
        }
        LocalSaleRecoveryJournal(context).use { journal ->
            assertEquals(LocalSaleRecoveryJournal.State.UNKNOWN, journal.pendingFor(scope)?.state)
            assertEquals(prepared.transactionId, journal.pendingFor(scope)?.transactionId)
            assertThrows(SQLiteException::class.java) { journal.markDispatching(scope, prepared.transactionId) }
            assertThrows(SQLiteException::class.java) { journal.writableDatabase.delete("local_sale_recovery", null, null) }
        }
    }

    @Test fun v1MigrationPreservesUnboundObligationAndNeverAdoptsIt() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val statements = JSONArray(instrumentation.context.assets.open("sale-journal-v1.json").bufferedReader().use { it.readText() })
        context.openOrCreateDatabase(RecoveryTestContext.SALE_DB, Context.MODE_PRIVATE, null).use { db ->
            for (index in 0 until statements.length()) db.execSQL(statements.getString(index))
            db.execSQL("INSERT INTO local_sale_recovery(slot,transaction_id,merchant_id,store_id,terminal_id,state) VALUES(1,?,?,?,?, 'PREPARED')",
                arrayOf(RecoveryFixtures.id(50).toString(), RecoveryFixtures.id(2).toString(), RecoveryFixtures.id(3).toString(), RecoveryFixtures.id(4).toString()))
            db.version = 1
        }
        LocalSaleRecoveryJournal(context).use { journal ->
            val recovered = checkNotNull(journal.pending())
            assertEquals(RecoveryFixtures.id(50), recovered.transactionId)
            assertNull(recovered.scope)
            assertEquals(2, journal.readableDatabase.version)
            assertThrows(SQLiteException::class.java) { journal.pendingFor(RecoveryFixtures.saleScope) }
            assertThrows(SQLiteException::class.java) { journal.prepare(RecoveryFixtures.saleScope) }
            assertThrows(SQLiteException::class.java) { journal.markDispatching(RecoveryFixtures.saleScope, recovered.transactionId) }
            assertEquals(recovered, journal.pending())
        }
    }

    @Test fun financialDecisionRecoveryIsScopedAndTerminalObservationIsImmutable() {
        val scope = RecoveryFixtures.decisionScope
        val request = RecoveryFixtures.id(60)
        FinancialDecisionRecoveryJournal(context).use { it.prepare(scope, request) }
        FinancialDecisionRecoveryJournal(context).use { journal ->
            assertEquals(request, journal.pending(scope)?.requestId)
            assertNull(journal.pending(scope.copy(originHash = "b".repeat(64))))
            assertThrows(SQLiteException::class.java) {
                journal.observe(scope, RecoveryFixtures.id(61), FinancialDecisionRecoveryJournal.Observation.REJECTED)
            }
            assertEquals(request, journal.pending(scope)?.requestId)
            journal.observe(scope, request, FinancialDecisionRecoveryJournal.Observation.REJECTED)
            assertNull(journal.pending(scope))
            assertThrows(SQLiteException::class.java) { journal.prepare(scope, request) }
            assertThrows(SQLiteException::class.java) {
                journal.observe(scope, request, FinancialDecisionRecoveryJournal.Observation.APPROVED)
            }
            assertThrows(SQLiteException::class.java) { journal.writableDatabase.delete("financial_decision_recovery", null, null) }
        }
    }

    @Test fun corruptHoldDatabaseFailsWithoutDeletingTheOnlyRecoveryFile() {
        val file = context.getDatabasePath(RecoveryTestContext.HOLD_DB)
        file.parentFile!!.mkdirs()
        val corrupted = ByteArray(4096) { 88 }
        file.writeBytes(corrupted)
        HoldReviewSubmissionJournal(context).use { journal ->
            assertThrows(SQLiteException::class.java) { journal.pending(RecoveryFixtures.holdScope) }
        }
        assertTrue(file.exists())
        assertArrayEquals(corrupted, file.readBytes())
    }
}
