package com.facposmobile.recovery

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

/** Staged and unregistered. All admitted work is a status GET; no generic dispatch or payload. */
internal class StatusReadOutboxModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val journal = StatusReadOutboxJournal(context)
    private val lock = Any()
    override fun getName() = "FacStatusReadOutbox"

    private fun scope(origin: String, actor: String, merchant: String, store: String) = StatusReadOutboxJournal.Scope(
        SaleRecoveryScopeFactory.originHash(origin), SaleRecoveryScopeFactory.uuid(actor),
        SaleRecoveryScopeFactory.uuid(merchant), SaleRecoveryScopeFactory.uuid(store))
    private fun optionalId(value: String?) = value?.let { SaleRecoveryScopeFactory.uuid(it) }
    private fun lease(kind: String, intent: String, digest: String, version: Int, token: String) =
        StatusReadOutboxJournal.Lease(StatusReadOutboxJournal.Kind.valueOf(kind), SaleRecoveryScopeFactory.uuid(intent),
            digest, version, SaleRecoveryScopeFactory.uuid(token))
    private fun map(work: StatusReadOutboxJournal.Work) = Arguments.createMap().apply {
        putString("kind", work.target.kind.name); putString("intentId", work.target.intentId.toString())
        putString("terminalId", work.target.terminal.toString()); putString("clientTransactionId", work.target.transaction.toString())
        putString("caseId", work.target.caseId?.toString()); putString("requestId", work.target.request?.toString())
        putString("evidenceId", work.target.evidence?.toString()); putString("referenceDigest", work.referenceDigest)
        putString("state", work.state.name); putInt("attempts", work.attempts); putInt("version", work.version)
        putDouble("nextAttemptAt", work.nextAttemptAt.toDouble()); putString("leaseToken", work.leaseToken?.toString())
        if (work.leaseUntil == null) putNull("leaseUntil") else putDouble("leaseUntil", work.leaseUntil.toDouble())
    }
    private fun execute(promise: Promise, action: () -> Any?) {
        try { promise.resolve(synchronized(lock) { action() }) }
        catch (_: Exception) { promise.reject("STATUS_OUTBOX_UNAVAILABLE", "Local status work unavailable") }
    }

    @ReactMethod
    fun enqueue(origin: String, actor: String, merchant: String, store: String, kind: String,
        terminal: String, transaction: String, caseId: String?, request: String?, evidence: String?, promise: Promise) = execute(promise) {
        map(journal.enqueue(scope(origin, actor, merchant, store), StatusReadOutboxJournal.Target(
            StatusReadOutboxJournal.Kind.valueOf(kind), SaleRecoveryScopeFactory.uuid(terminal),
            SaleRecoveryScopeFactory.uuid(transaction), optionalId(caseId), optionalId(request), optionalId(evidence))))
    }

    @ReactMethod
    fun claim(origin: String, actor: String, merchant: String, store: String, promise: Promise) = execute(promise) {
        journal.claim(scope(origin, actor, merchant, store))?.let { map(it) }
    }

    @ReactMethod
    fun observe(origin: String, actor: String, merchant: String, store: String, kind: String, intent: String,
        digest: String, version: Int, token: String, promise: Promise) = execute(promise) {
        journal.observe(scope(origin, actor, merchant, store), lease(kind, intent, digest, version, token)); true
    }

    @ReactMethod
    fun defer(origin: String, actor: String, merchant: String, store: String, kind: String, intent: String,
        digest: String, version: Int, token: String, manualReview: Boolean, promise: Promise) = execute(promise) {
        journal.defer(scope(origin, actor, merchant, store), lease(kind, intent, digest, version, token), manualReview); true
    }

    override fun invalidate() {
        synchronized(lock) { journal.close() }
        super.invalidate()
    }
}

// Future explicit composition only; do not register with the current app.
internal class StatusReadOutboxPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> = listOf(StatusReadOutboxModule(context))
    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
