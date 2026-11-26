package com.facposmobile.recovery

import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.ReactPackage
import com.facebook.react.uimanager.ViewManager
import java.net.URI
import java.security.MessageDigest
import java.util.UUID

/** Local-only RN bridge. Not a server authentication or payment authority. */
internal class FinancialDecisionRecoveryModule(context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {
    private val journal = FinancialDecisionRecoveryJournal(context)
    private val lock = Any()

    override fun getName() = "FacFinancialDecisionRecovery"

    private fun uuid(value: String): UUID {
        val id = UUID.fromString(value)
        require(id.toString().equals(value, ignoreCase = true))
        return id
    }

    private fun scope(origin: String, actor: String, merchant: String, store: String):
        FinancialDecisionRecoveryJournal.Scope {
        val uri = URI(origin)
        require(uri.scheme == "https" && uri.host != null && uri.rawUserInfo == null &&
            uri.rawPath.isNullOrEmpty() && uri.rawQuery == null && uri.rawFragment == null)
        val hash = MessageDigest.getInstance("SHA-256").digest(origin.toByteArray(Charsets.UTF_8))
            .joinToString("") { "%02x".format(it.toInt() and 0xff) }
        return FinancialDecisionRecoveryJournal.Scope(hash, uuid(actor), uuid(merchant), uuid(store))
    }

    private fun execute(promise: Promise, operation: () -> Any?) {
        try {
            promise.resolve(synchronized(lock) { operation() })
        } catch (_: Exception) {
            // No origin, identifiers, or database internals in JS error messages.
            promise.reject("DECISION_RECOVERY_UNAVAILABLE", "Local recovery operation failed")
        }
    }

    @ReactMethod
    fun pending(origin: String, actor: String, merchant: String, store: String, promise: Promise) =
        execute(promise) { journal.pending(scope(origin, actor, merchant, store))?.requestId?.toString() }

    @ReactMethod
    fun prepare(origin: String, actor: String, merchant: String, store: String,
                request: String, promise: Promise) =
        execute(promise) {
            journal.prepare(scope(origin, actor, merchant, store), uuid(request))
            true
        }

    @ReactMethod
    fun observe(origin: String, actor: String, merchant: String, store: String,
                request: String, state: String, promise: Promise) =
        execute(promise) {
            journal.observe(scope(origin, actor, merchant, store), uuid(request),
                FinancialDecisionRecoveryJournal.Observation.valueOf(state))
            true
        }

    override fun invalidate() {
        synchronized(lock) { journal.close() }
        super.invalidate()
    }
}

class FinancialDecisionRecoveryPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
        listOf(FinancialDecisionRecoveryModule(context))

    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}
