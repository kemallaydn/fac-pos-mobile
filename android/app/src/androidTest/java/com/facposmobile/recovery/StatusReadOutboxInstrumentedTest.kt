package com.facposmobile.recovery

import android.database.sqlite.SQLiteException
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.util.UUID
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class StatusReadOutboxInstrumentedTest {
    private lateinit var context: RecoveryTestContext
    private var now = 1_000L

    @Before fun isolateFiles() {
        context = RecoveryTestContext(InstrumentationRegistry.getInstrumentation().targetContext,
            "pos_test_outbox_${UUID.randomUUID().toString().replace("-", "")}_")
        context.assertFresh()
    }

    @After fun removeOnlyTestFiles() { context.cleanup() }

    private fun lease(work: StatusReadOutboxJournal.Work) = StatusReadOutboxJournal.Lease(
        work.target.kind, work.target.intentId, work.referenceDigest, work.version, checkNotNull(work.leaseToken))

    @Test fun nativeLeaseSurvivesReopenAndOnlyExactObservationClosesIt() {
        val scope = RecoveryFixtures.outboxScope
        val target = RecoveryFixtures.outboxTarget
        val claimed = StatusReadOutboxJournal(context) { now }.use { journal ->
            val first = journal.enqueue(scope, target)
            assertEquals(first, journal.enqueue(scope, target))
            assertThrows(SQLiteException::class.java) { journal.enqueue(scope, target.copy(terminal = RecoveryFixtures.id(90))) }
            checkNotNull(journal.claim(scope))
        }
        StatusReadOutboxJournal(context) { now }.use { journal ->
            assertEquals(claimed, journal.enqueue(scope, target))
            assertNull(journal.claim(scope))
            assertNull(journal.claim(scope.copy(actor = RecoveryFixtures.id(91))))
            assertThrows(SQLiteException::class.java) { journal.observe(scope, lease(claimed).copy(token = RecoveryFixtures.id(92))) }
            journal.observe(scope, lease(claimed))
            assertEquals(StatusReadOutboxJournal.State.OBSERVED, journal.enqueue(scope, target).state)
            assertNull(journal.claim(scope))
            assertThrows(SQLiteException::class.java) { journal.observe(scope, lease(claimed)) }
            journal.readableDatabase.rawQuery("SELECT count(*) FROM status_read_outbox_history", null).use { cursor ->
                assertTrue(cursor.moveToFirst())
                assertEquals(3, cursor.getInt(0))
            }
            assertThrows(SQLiteException::class.java) { journal.writableDatabase.delete("status_read_outbox_history", null, null) }
        }
    }

    @Test fun lostLeasesBackOffAndStopAfterFiveStatusReadAttempts() {
        val scope = RecoveryFixtures.outboxScope
        val target = RecoveryFixtures.outboxTarget
        StatusReadOutboxJournal(context) { now }.use { journal ->
            journal.enqueue(scope, target)
            for (attempt in 1..5) {
                val claimed = checkNotNull(journal.claim(scope))
                assertEquals(attempt, claimed.attempts)
                assertEquals(attempt * 2 - 1, claimed.version)
                now = checkNotNull(claimed.leaseUntil)
                // Expiry only schedules a delayed status read; it cannot claim immediately.
                assertNull(journal.claim(scope))
                assertThrows(SQLiteException::class.java) { journal.observe(scope, lease(claimed)) }
                val current = journal.enqueue(scope, target)
                if (attempt < 5) {
                    assertEquals(StatusReadOutboxJournal.State.READY, current.state)
                    assertTrue(current.nextAttemptAt > now)
                    now = current.nextAttemptAt
                } else {
                    assertEquals(StatusReadOutboxJournal.State.MANUAL_REVIEW, current.state)
                    assertEquals(10, current.version)
                }
            }
            now += 1_000_000L
            assertNull(journal.claim(scope))
            journal.readableDatabase.rawQuery("SELECT count(*) FROM status_read_outbox_history", null).use { cursor ->
                assertTrue(cursor.moveToFirst())
                assertEquals(11, cursor.getInt(0))
            }
            assertThrows(SQLiteException::class.java) { journal.writableDatabase.delete("status_read_outbox", null, null) }
        }
    }
}
