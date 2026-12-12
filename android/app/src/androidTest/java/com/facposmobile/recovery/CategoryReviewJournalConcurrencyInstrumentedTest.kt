package com.facposmobile.recovery

import android.database.sqlite.SQLiteConstraintException
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.util.UUID
import java.util.concurrent.Callable
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/** Separate SQLiteOpenHelper instances on a test-only file; never real register data. */
@RunWith(AndroidJUnit4::class)
class CategoryReviewJournalConcurrencyInstrumentedTest {
    private lateinit var context: RecoveryTestContext
    private val origin = "https://pos.example.test"
    private val actor = RecoveryFixtures.id(21).toString()
    private val merchant = RecoveryFixtures.id(22).toString()
    private val store = RecoveryFixtures.id(23).toString()
    private val category = RecoveryFixtures.id(24).toString()

    private data class Attempt(val actor: String, val store: String,
        val category: String, val version: String)
    private data class Outcome(val attempt: Attempt,
        val pending: CategoryReviewSubmissionJournal.Pending?)

    @Before fun isolateFiles() {
        context = RecoveryTestContext(InstrumentationRegistry.getInstrumentation().targetContext,
            "pos_test_${UUID.randomUUID().toString().replace("-", "")}_")
        context.assertFresh()
        withAdapter { assertNull(it.pending(origin, actor, merchant, store)) }
    }

    @After fun removeOnlyTestFiles() { context.cleanup() }

    private fun <T> withAdapter(block: (CategoryReviewSubmissionAdapter) -> T): T {
        val adapter = CategoryReviewSubmissionAdapter(context)
        return try { block(adapter) } finally { adapter.close() }
    }

    private fun compete(first: Attempt, second: Attempt): List<Outcome> {
        val ready = CountDownLatch(2)
        val start = CountDownLatch(1)
        val pool = Executors.newFixedThreadPool(2)
        try {
            val results = listOf(first, second).map { attempt ->
                pool.submit(Callable {
                    withAdapter { adapter ->
                        // Open both real connections before competing for the write.
                        assertNull(adapter.pending(origin, attempt.actor, merchant, attempt.store))
                        ready.countDown()
                        check(start.await(20, TimeUnit.SECONDS)) { "Start gate timed out" }
                        val pending = try {
                            adapter.prepare(origin, attempt.actor, merchant, attempt.store,
                                attempt.category, attempt.version, "NEEDS_REVISION")
                        } catch (_: SQLiteConstraintException) {
                            null
                        }
                        Outcome(attempt, pending)
                    }
                })
            }
            assertTrue("Both journal handles must be ready", ready.await(20, TimeUnit.SECONDS))
            start.countDown()
            return results.map { it.get(30, TimeUnit.SECONDS) }
        } finally {
            start.countDown()
            pool.shutdownNow()
            check(pool.awaitTermination(30, TimeUnit.SECONDS)) { "Test workers still active" }
        }
    }

    private fun verifyOneWinner(outcomes: List<Outcome>) {
        assertEquals(1, outcomes.count { it.pending != null })
        val winner = outcomes.single { it.pending != null }
        val pending = requireNotNull(winner.pending)
        assertEquals(4, pending.requestId.version())
        assertEquals(2, pending.requestId.variant())
        withAdapter { adapter ->
            assertEquals(pending, adapter.pending(origin, winner.attempt.actor, merchant, winner.attempt.store))
            val loser = outcomes.single { it.pending == null }
            if (loser.attempt.store != winner.attempt.store) {
                assertNull(adapter.pending(origin, loser.attempt.actor, merchant, loser.attempt.store))
            }
            assertThrows(SQLiteConstraintException::class.java) {
                adapter.prepare(origin, winner.attempt.actor, merchant, winner.attempt.store,
                    winner.attempt.category, winner.attempt.version, "NEEDS_REVISION")
            }
        }
    }

    @Test fun simultaneousSameScopeCannotCreateTwoRequests() {
        val same = Attempt(actor, store, category, "0")
        verifyOneWinner(compete(same, same))
    }

    @Test fun simultaneousDifferentStoreAndCategoryStillHaveOnePendingPerActorMerchant() {
        val first = Attempt(actor, store, category, "0")
        val second = Attempt(actor, RecoveryFixtures.id(25).toString(),
            RecoveryFixtures.id(26).toString(), "1")
        verifyOneWinner(compete(first, second))
    }

    @Test fun differentActorsKeepSeparateLocalObligations() {
        val first = Attempt(actor, store, category, "0")
        val second = Attempt(RecoveryFixtures.id(27).toString(), store, category, "0")
        val outcomes = compete(first, second)
        assertEquals(2, outcomes.count { it.pending != null })
        val requests = outcomes.map { requireNotNull(it.pending).requestId }
        assertNotEquals(requests[0], requests[1])
        // Local separation does not authorize two server writes: POST version CAS remains mandatory.
        withAdapter { adapter ->
            for (outcome in outcomes) {
                assertEquals(outcome.pending,
                    adapter.pending(origin, outcome.attempt.actor, merchant, outcome.attempt.store))
            }
        }
    }
}
