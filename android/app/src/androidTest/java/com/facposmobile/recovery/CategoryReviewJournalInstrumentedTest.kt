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
class CategoryReviewJournalInstrumentedTest {
    private lateinit var context: RecoveryTestContext
    private val origin = "https://pos.example.test"
    private val actor = RecoveryFixtures.id(1).toString()
    private val merchant = RecoveryFixtures.id(2).toString()
    private val store = RecoveryFixtures.id(3).toString()
    private val otherStore = RecoveryFixtures.id(4).toString()
    private val category = RecoveryFixtures.id(5).toString()
    private val decision = "NEEDS_REVISION"

    @Before fun isolateFiles() {
        context = RecoveryTestContext(InstrumentationRegistry.getInstrumentation().targetContext,
            "pos_test_${UUID.randomUUID().toString().replace("-", "")}_")
        context.assertFresh()
    }

    @After fun removeOnlyTestFiles() { context.cleanup() }

    private fun <T> withAdapter(block: (CategoryReviewSubmissionAdapter) -> T): T {
        val adapter = CategoryReviewSubmissionAdapter(context)
        return try { block(adapter) } finally { adapter.close() }
    }

    @Test fun reopenPreservesNativeRequestAndWrongScopeCannotObserve() {
        val prepared = withAdapter { it.prepare(origin, actor, merchant, store, category, "0", decision) }
        assertEquals(4, prepared.requestId.version())
        assertEquals(2, prepared.requestId.variant())
        withAdapter {
            assertEquals(prepared, it.pending(origin, actor, merchant, store))
            assertNull(it.pending(origin, actor, merchant, otherStore))
            assertNull(it.pending("https://other.example.test", actor, merchant, store))
            assertThrows(SQLiteException::class.java) {
                it.prepare(origin, actor, merchant, otherStore, category, "1", decision)
            }
            assertThrows(SQLiteException::class.java) {
                it.observe(origin, actor, merchant, otherStore, category, "0", decision, prepared.requestId.toString())
            }
            assertThrows(SQLiteException::class.java) {
                it.observe(origin, actor, merchant, store, category, "1", decision, prepared.requestId.toString())
            }
            assertEquals(prepared, it.pending(origin, actor, merchant, store))
            it.observe(origin, actor, merchant, store, category, "0", decision, prepared.requestId.toString())
            assertNull(it.pending(origin, actor, merchant, store))
            assertThrows(SQLiteException::class.java) {
                it.prepare(origin, actor, merchant, otherStore, category, "0", decision)
            }
            val next = it.prepare(origin, actor, merchant, otherStore, category, "1", decision)
            assertNotEquals(prepared.requestId, next.requestId)
        }
    }

    @Test fun invalidOriginVersionIdentityAndDecisionDoNotPrepare() {
        withAdapter {
            for (invalid in listOf(origin + "/", origin + ":443", "http://pos.example.test",
                origin + "?query=1", "https://user@pos.example.test")) {
                assertThrows(IllegalArgumentException::class.java) {
                    it.prepare(invalid, actor, merchant, store, category, "0", decision)
                }
            }
            for (invalid in listOf("01", "-1", "1.0", "1\n", "1000000000000", "")) {
                assertThrows(IllegalArgumentException::class.java) {
                    it.prepare(origin, actor, merchant, store, category, invalid, decision)
                }
            }
            assertThrows(IllegalArgumentException::class.java) {
                it.prepare(origin, "bad", merchant, store, category, "0", decision)
            }
            assertThrows(IllegalArgumentException::class.java) {
                it.prepare(origin, actor, merchant, store, category, "0", "APPROVED")
            }
            assertNull(it.pending(origin, actor, merchant, store))
            val max = it.prepare(origin, actor, merchant, store, category, "999999999999", decision)
            assertEquals(999999999999L, max.target.expectedVersion)
        }
    }

    @Test fun exactActorMerchantOriginAndRequestAreRequiredForObservation() {
        val prepared = withAdapter { it.prepare(origin, actor, merchant, store, category, "0", decision) }
        val request = prepared.requestId.toString()
        val otherActor = RecoveryFixtures.id(6).toString()
        val otherMerchant = RecoveryFixtures.id(7).toString()
        val otherOrigin = "https://other.example.test"
        withAdapter {
            assertNull(it.pending(otherOrigin, actor, merchant, store))
            assertNull(it.pending(origin, otherActor, merchant, store))
            assertNull(it.pending(origin, actor, otherMerchant, store))
            assertThrows(SQLiteException::class.java) {
                it.observe(otherOrigin, actor, merchant, store, category, "0", decision, request)
            }
            assertThrows(SQLiteException::class.java) {
                it.observe(origin, otherActor, merchant, store, category, "0", decision, request)
            }
            assertThrows(SQLiteException::class.java) {
                it.observe(origin, actor, otherMerchant, store, category, "0", decision, request)
            }
            assertThrows(SQLiteException::class.java) {
                it.observe(origin, actor, merchant, store, category, "0", "READY_FOR_FURTHER_VERIFICATION", request)
            }
            assertThrows(SQLiteException::class.java) {
                it.observe(origin, actor, merchant, store, category, "0", decision, RecoveryFixtures.id(8).toString())
            }
            assertThrows(IllegalArgumentException::class.java) {
                it.observe(origin, actor, merchant, store, category, "0", decision, "00000000-0000-1000-8000-000000000008")
            }
            assertThrows(IllegalArgumentException::class.java) {
                it.observe(origin, actor, merchant, store, category, "0", decision, "00000000-0000-4000-0000-000000000008")
            }
            assertEquals(prepared, it.pending(origin, actor, merchant, store))
            it.observe(origin, actor, merchant, store, category, "0", decision, request)
            assertNull(it.pending(origin, actor, merchant, store))
        }
    }
}
