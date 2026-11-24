package com.facposmobile.recovery

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import java.net.URI
import java.security.MessageDigest
import java.util.Locale
import java.util.UUID

/** Device-wide signal and exact-scope read only; no mutation or payment authority. */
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

    private fun uuid(value: String): UUID {
        val parsed = UUID.fromString(value)
        require(parsed.toString() == value)
        return parsed
    }

    private fun scope(origin: String, actor: String, merchant: String, store: String,
                      terminal: String): LocalSaleRecoveryJournal.Scope {
        val uri = URI(origin)
        val host = requireNotNull(uri.host)
        require(uri.scheme == "https" && host == host.lowercase(Locale.ROOT) &&
            uri.rawUserInfo == null && uri.rawPath.isNullOrEmpty() &&
            uri.rawQuery == null && uri.rawFragment == null &&
            (uri.port == -1 || uri.port in 1..65535 && uri.port != 443))
        require(origin == "https://" + host + (if (uri.port == -1) "" else ":" + uri.port))
        val hash = MessageDigest.getInstance("SHA-256").digest(origin.toByteArray(Charsets.UTF_8))
            .joinToString("") { "%02x".format(it.toInt() and 0xff) }
        return LocalSaleRecoveryJournal.Scope(hash, uuid(actor), uuid(merchant), uuid(store), uuid(terminal))
    }

    /** Only exact matching V2 metadata; unbound/mismatched rows reject, never return empty. */
    @ReactMethod
    fun pendingFor(origin: String, actor: String, merchant: String, store: String,
                   terminal: String, promise: Promise) {
        try {
            val result = synchronized(lock) {
                journal.pendingFor(scope(origin, actor, merchant, store, terminal))
                    ?.transactionId?.toString()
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
