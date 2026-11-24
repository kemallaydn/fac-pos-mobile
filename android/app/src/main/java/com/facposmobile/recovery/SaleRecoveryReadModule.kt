package com.facposmobile.recovery

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

/** Device-wide read-only signal. Never expose sale or tenant identifiers to JS. */
internal class SaleRecoveryReadModule(context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {
    private val journal = LocalSaleRecoveryJournal(context)
    private val lock = Any()

    override fun getName() = "FacSaleRecoveryRead"

    @ReactMethod
    fun read(promise: Promise) {
        try {
            val result = synchronized(lock) {
                if (journal.pending() == null) "EMPTY" else "BLOCKED"
            }
            promise.resolve(result)
        } catch (_: Exception) {
            promise.reject("SALE_RECOVERY_UNAVAILABLE", "Local sale recovery unavailable")
        }
    }

    override fun invalidate() {
        synchronized(lock) { journal.close() }
        super.invalidate()
    }
}

class SaleRecoveryReadPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
        listOf(SaleRecoveryReadModule(context))

    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}
