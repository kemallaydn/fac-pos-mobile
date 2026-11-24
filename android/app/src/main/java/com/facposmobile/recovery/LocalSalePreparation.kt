package com.facposmobile.recovery

import android.content.Context
import android.database.sqlite.SQLiteException
import java.io.Closeable
import java.util.UUID

/**
 * Dormant native adapter for a future admitted checkout. Not registered as a
 * React Native module. A scope is not proof of authorization or payment readiness.
 * There is deliberately no provider call, clearance or retry operation.
 */
internal class LocalSalePreparation(context: Context) : Closeable {
    private val journal = LocalSaleRecoveryJournal(context)
    private val lock = Any()

    /** Returns the native-generated identity only after commit and exact readback. */
    fun prepare(origin: String, actor: String, merchant: String, store: String,
                terminal: String): UUID = synchronized(lock) {
        val scope = SaleRecoveryScopeFactory.from(origin, actor, merchant, store, terminal)
        val prepared = journal.prepare(scope)
        val persisted = journal.pendingFor(scope)
        if (persisted == null || persisted != prepared || persisted.state != LocalSaleRecoveryJournal.State.PREPARED) {
            throw SQLiteException("Sale preparation not verified")
        }
        prepared.transactionId
    }

    override fun close() {
        synchronized(lock) { journal.close() }
    }
}
