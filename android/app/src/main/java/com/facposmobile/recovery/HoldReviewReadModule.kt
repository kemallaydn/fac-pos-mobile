package com.facposmobile.recovery

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

/** Exposes only exact scoped pending metadata. No prepare, observe, or payment action. */
internal class HoldReviewReadModule(context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {
    private val adapter = HoldReviewSubmissionAdapter(context)
    private val lock = Any()

    override fun getName() = "FacHoldReviewRead"

    @ReactMethod
    fun pending(origin: String, actor: String, merchant: String, store: String, promise: Promise) {
        try {
            val result = synchronized(lock) {
                adapter.pending(origin, actor, merchant, store)?.let { record ->
                    Arguments.createMap().apply {
                        putString("terminalId", record.target.terminal.toString())
                        putString("clientTransactionId", record.target.transaction.toString())
                        putString("caseId", record.target.caseId.toString())
                        putString("evidenceId", record.target.evidence.toString())
                        putString("requestId", record.requestId.toString())
                    }
                }
            }
            promise.resolve(result)
        } catch (_: Exception) {
            promise.reject("HOLD_RECOVERY_UNAVAILABLE", "Local HOLD recovery unavailable")
        }
    }

    override fun invalidate() {
        synchronized(lock) { adapter.close() }
        super.invalidate()
    }
}

class HoldReviewReadPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
        listOf(HoldReviewReadModule(context))

    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}
