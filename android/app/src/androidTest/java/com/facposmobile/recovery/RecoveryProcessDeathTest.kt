package com.facposmobile.recovery

import android.database.sqlite.SQLiteException
import android.os.Bundle
import android.os.Process
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import java.util.UUID
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val PROCESS_PREFIX = "pos_test_process_death_"
private const val MARKER_FILE = "pos_test_process_death.json"
private val categoryScope = CategoryReviewSubmissionJournal.Scope(
    RecoveryFixtures.origin, RecoveryFixtures.id(1), RecoveryFixtures.id(2), RecoveryFixtures.id(3),
)
private val categoryTarget = CategoryReviewSubmissionJournal.Target(
    RecoveryFixtures.id(71), 7L, CategoryReviewSubmissionJournal.Decision.NEEDS_REVISION,
)

/** Explicitly invoked by the emulator script; excluded from ordinary test runs. */
@RunWith(AndroidJUnit4::class)
class RecoveryProcessDeathWriterTest {
    @Test fun commitAllJournalsThenKillWithoutClosingThem() {
        assumeTrue(InstrumentationRegistry.getArguments().getString("posProcessDeath") == "true")
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val target = instrumentation.targetContext
        val context = RecoveryTestContext(target, PROCESS_PREFIX)
        context.assertFresh()
        val marker = File(target.filesDir, MARKER_FILE)
        check(!marker.exists()) { "Process-death marker already exists" }

        // Intentionally no use/finally/close: the next statement kills this process.
        val holdJournal = HoldReviewSubmissionJournal(context)
        val hold = holdJournal.prepare(RecoveryFixtures.holdScope, RecoveryFixtures.holdTarget)
        val saleJournal = LocalSaleRecoveryJournal(context)
        val sale = saleJournal.prepare(RecoveryFixtures.saleScope)
        saleJournal.markDispatching(RecoveryFixtures.saleScope, sale.transactionId)
        val decisionJournal = FinancialDecisionRecoveryJournal(context)
        val decision = RecoveryFixtures.id(70)
        decisionJournal.prepare(RecoveryFixtures.decisionScope, decision)
        val outboxJournal = StatusReadOutboxJournal(context) { 1_000L }
        outboxJournal.enqueue(RecoveryFixtures.outboxScope, RecoveryFixtures.outboxTarget)
        val outbox = checkNotNull(outboxJournal.claim(RecoveryFixtures.outboxScope))
        val categoryJournal = CategoryReviewSubmissionJournal(context)
        val category = categoryJournal.prepare(categoryScope, categoryTarget)
        val expected = JSONObject().apply {
            put("pid", Process.myPid())
            put("hold", hold.requestId.toString())
            put("sale", sale.transactionId.toString())
            put("decision", decision.toString())
            put("outboxLease", checkNotNull(outbox.leaseToken).toString())
            put("outboxDigest", outbox.referenceDigest)
            put("categoryRequest", category.requestId.toString())
            put("categoryId", category.target.category.toString())
            put("categoryVersion", category.target.expectedVersion)
            put("categoryDecision", category.target.decision.name)
        }.toString().toByteArray(Charsets.UTF_8)
        marker.outputStream().use { stream ->
            stream.write(expected)
            stream.fd.sync()
        }
        instrumentation.sendStatus(2, Bundle().apply { putString("stream", "POS_PROCESS_DEATH_READY\n") })
        Process.killProcess(Process.myPid())
        error("Process kill unexpectedly returned")
    }
}

/** A new instrumentation process must read exactly the committed obligations. */
@RunWith(AndroidJUnit4::class)
class RecoveryProcessDeathReaderTest {
    @Test fun newProcessFindsExactUnresolvedIdentities() {
        assumeTrue(InstrumentationRegistry.getArguments().getString("posProcessDeath") == "true")
        val target = InstrumentationRegistry.getInstrumentation().targetContext
        val context = RecoveryTestContext(target, PROCESS_PREFIX)
        val marker = File(target.filesDir, MARKER_FILE)
        assertTrue("Missing durable process-death marker", marker.exists())
        val expected = JSONObject(marker.readText())
        assertNotEquals("The reader must be a new process", expected.getInt("pid"), Process.myPid())
        try {
            HoldReviewSubmissionJournal(context).use { journal ->
                val pending = checkNotNull(journal.pending(RecoveryFixtures.holdScope))
                assertEquals(UUID.fromString(expected.getString("hold")), pending.requestId)
                assertEquals(RecoveryFixtures.holdTarget, pending.target)
            }
            LocalSaleRecoveryJournal(context).use { journal ->
                val pending = checkNotNull(journal.pendingFor(RecoveryFixtures.saleScope))
                assertEquals(UUID.fromString(expected.getString("sale")), pending.transactionId)
                assertEquals(LocalSaleRecoveryJournal.State.DISPATCHING, pending.state)
            }
            FinancialDecisionRecoveryJournal(context).use { journal ->
                assertEquals(UUID.fromString(expected.getString("decision")),
                    journal.pending(RecoveryFixtures.decisionScope)?.requestId)
            }
            StatusReadOutboxJournal(context) { 1_000L }.use { journal ->
                val work = journal.enqueue(RecoveryFixtures.outboxScope, RecoveryFixtures.outboxTarget)
                assertEquals(StatusReadOutboxJournal.State.LEASED, work.state)
                assertEquals(expected.getString("outboxLease"), work.leaseToken?.toString())
                assertEquals(expected.getString("outboxDigest"), work.referenceDigest)
                assertEquals(1, work.attempts)
                assertEquals(1, work.version)
                assertNull(journal.claim(RecoveryFixtures.outboxScope))
            }
            CategoryReviewSubmissionJournal(context).use { journal ->
                val pending = checkNotNull(journal.pending(categoryScope))
                assertEquals(UUID.fromString(expected.getString("categoryRequest")), pending.requestId)
                assertEquals(categoryTarget, pending.target)
                assertEquals(UUID.fromString(expected.getString("categoryId")), pending.target.category)
                assertEquals(expected.getLong("categoryVersion"), pending.target.expectedVersion)
                assertEquals(expected.getString("categoryDecision"), pending.target.decision.name)
                assertNull(journal.pending(categoryScope.copy(store = RecoveryFixtures.id(72))))
                assertNull(journal.pending(categoryScope.copy(actor = RecoveryFixtures.id(73))))
                assertThrows(SQLiteException::class.java) {
                    journal.prepare(categoryScope, categoryTarget)
                }
                assertEquals(pending, journal.pending(categoryScope))
            }
        } finally {
            context.cleanup()
            check(marker.delete())
        }
    }
}
