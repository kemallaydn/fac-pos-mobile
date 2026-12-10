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

/** Explicit debug-only journal port. No HTTP, tokens or approval authority. */
internal class CategoryReviewJournalModule(context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {
    private val adapter = CategoryReviewSubmissionAdapter(context)
    private val lock = Any()
    private var closed = false

    override fun getName() = "FacCategoryReviewJournal"

    override fun getConstants(): Map<String, Any> = mapOf(
        "submissionEnabled" to (BuildConfig.DEBUG && BuildConfig.CATEGORY_REVIEW_SUBMISSION_ENABLED)
    )

    private fun asMap(record: CategoryReviewSubmissionJournal.Pending) =
        Arguments.createMap().apply {
            putString("categoryId", record.target.category.toString())
            putString("expectedVersion", record.target.expectedVersion.toString())
            putString("decision", record.target.decision.name)
            putString("requestId", record.requestId.toString())
        }

    private fun execute(promise: Promise, operation: () -> Any?) {
        try {
            val result = synchronized(lock) {
                check(BuildConfig.DEBUG && BuildConfig.CATEGORY_REVIEW_SUBMISSION_ENABLED && !closed)
                operation()
            }
            promise.resolve(result)
        } catch (_: Exception) {
            promise.reject("CATEGORY_REVIEW_JOURNAL_UNAVAILABLE", "Local category review journal operation failed")
        }
    }

    @ReactMethod
    fun pending(origin: String, actor: String, merchant: String, store: String, promise: Promise) =
        execute(promise) { adapter.pending(origin, actor, merchant, store)?.let { asMap(it) } }

    @ReactMethod
    fun prepare(origin: String, actor: String, merchant: String, store: String,
                category: String, version: String, decision: String, promise: Promise) =
        execute(promise) { asMap(adapter.prepare(origin, actor, merchant, store, category, version, decision)) }

    /** Not a trust boundary: caller must verify exact authenticated GET, never POST alone. */
    @ReactMethod
    fun observe(origin: String, actor: String, merchant: String, store: String,
                category: String, version: String, decision: String, request: String, promise: Promise) =
        execute(promise) {
            adapter.observe(origin, actor, merchant, store, category, version, decision, request)
            true
        }

    override fun invalidate() {
        try {
            synchronized(lock) {
                closed = true
                adapter.close()
            }
        } finally {
            super.invalidate()
        }
    }
}

internal class CategoryReviewJournalPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
        if (BuildConfig.DEBUG && BuildConfig.CATEGORY_REVIEW_SUBMISSION_ENABLED)
            listOf(CategoryReviewJournalModule(context)) else emptyList()

    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}
