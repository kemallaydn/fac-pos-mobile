package com.facposmobile.recovery

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * Deliberately NOT registered in MainApplication or a ReactPackage.
 * The single-slot retention policy and device tests must be approved first.
 * No clear, replace, network, financial or provider operation is exposed.
 */
internal class ReviewRequestRecoveryModule(context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {
    private val adapter = LocalReviewRequestPreparation(context)
    private val lock = Any()
    private var closed = false

    override fun getName() = "FacReviewRequestRecovery"

    private fun execute(promise: Promise, action: () -> LocalReviewRequestPreparation.Identity?) {
        try {
            val result = synchronized(lock) {
                check(!closed)
                action()?.let { identity ->
                    Arguments.createMap().apply {
                        putString("evidenceId", identity.evidenceId)
                        putString("requestId", identity.requestId)
                    }
                }
            }
            promise.resolve(result)
        } catch (_: Exception) {
            promise.reject("REVIEW_REQUEST_RECOVERY_UNAVAILABLE", "Local request recovery unavailable")
        }
    }

    @ReactMethod
    fun pending(origin: String, actor: String, merchant: String, store: String,
                terminal: String, transaction: String, caseId: String, promise: Promise) =
        execute(promise) { adapter.pending(origin, actor, merchant, store, terminal, transaction, caseId) }

    @ReactMethod
    fun prepare(origin: String, actor: String, merchant: String, store: String,
                terminal: String, transaction: String, caseId: String,
                evidenceId: String, promise: Promise) =
        execute(promise) { adapter.prepare(origin, actor, merchant, store, terminal, transaction, caseId, evidenceId) }

    override fun invalidate() {
        synchronized(lock) {
            closed = true
            adapter.close()
        }
        super.invalidate()
    }
}
