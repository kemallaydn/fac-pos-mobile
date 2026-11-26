package com.facposmobile.recovery

import com.facposmobile.BuildConfig
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

/**
 * Explicit debug-build-only journal port. Release and default debug builds keep
 * the mutation module absent. Local metadata is not financial authority.
 */
internal class HoldReviewJournalModule(context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {
    private val adapter = HoldReviewSubmissionAdapter(context)
    private val lock = Any()

    override fun getName() = "FacHoldReviewJournal"

    override fun getConstants(): Map<String, Any> = mapOf(
        "submissionEnabled" to (BuildConfig.DEBUG && BuildConfig.HOLD_REVIEW_SUBMISSION_ENABLED)
    )

    private fun asMap(record: HoldReviewSubmissionJournal.Pending) =
        Arguments.createMap().apply {
            putString("terminalId", record.target.terminal.toString())
            putString("clientTransactionId", record.target.transaction.toString())
            putString("caseId", record.target.caseId.toString())
            putString("evidenceId", record.target.evidence.toString())
            putString("requestId", record.requestId.toString())
        }

    private fun execute(promise: Promise, operation: () -> Any?) {
        try {
            check(BuildConfig.DEBUG && BuildConfig.HOLD_REVIEW_SUBMISSION_ENABLED)
            promise.resolve(synchronized(lock) { operation() })
        } catch (_: Exception) {
            promise.reject("HOLD_JOURNAL_UNAVAILABLE", "Local HOLD journal operation failed")
        }
    }

    @ReactMethod
    fun pending(origin: String, actor: String, merchant: String, store: String, promise: Promise) =
        execute(promise) { adapter.pending(origin, actor, merchant, store)?.let { asMap(it) } }

    @ReactMethod
    fun prepare(origin: String, actor: String, merchant: String, store: String,
                terminal: String, transaction: String, caseId: String, evidence: String, promise: Promise) =
        execute(promise) { asMap(adapter.prepare(origin, actor, merchant, store, terminal, transaction, caseId, evidence)) }

    /** Caller must verify exact authenticated GET first; never use a POST receipt. */
    @ReactMethod
    fun observe(origin: String, actor: String, merchant: String, store: String,
                terminal: String, transaction: String, caseId: String, evidence: String,
                request: String, promise: Promise) =
        execute(promise) {
            adapter.observe(origin, actor, merchant, store, terminal, transaction, caseId, evidence, request)
            true
        }

    override fun invalidate() {
        synchronized(lock) { adapter.close() }
        super.invalidate()
    }
}

// Registered only in the explicitly opted-in debug build.
internal class HoldReviewJournalPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
        listOf(HoldReviewJournalModule(context))
    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}

