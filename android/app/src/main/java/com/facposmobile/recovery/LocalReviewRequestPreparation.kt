package com.facposmobile.recovery

import android.content.Context
import java.io.Closeable
import java.util.UUID

/**
 * Local-only adapter. Intentionally not registered as a React Native module.
 * A canonical scope is not authorization; server and session gates remain mandatory.
 */
internal class LocalReviewRequestPreparation(context: Context) : Closeable {
    private val journal = LocalReviewRequestJournal(context)
    private val lock = Any()

    data class Identity(val evidenceId: String, val requestId: String)

    private fun uuid(value: String): UUID {
        val parsed = UUID.fromString(value)
        require(parsed.toString() == value)
        return parsed
    }

    private fun scope(origin: String, actor: String, merchant: String, store: String,
                      terminal: String, transaction: String, caseId: String) =
        LocalReviewRequestJournal.Scope(
            SaleRecoveryScopeFactory.from(origin, actor, merchant, store, terminal),
            uuid(transaction), uuid(caseId))

    fun pending(origin: String, actor: String, merchant: String, store: String,
                terminal: String, transaction: String, caseId: String): Identity? = synchronized(lock) {
        val row = journal.pending(scope(origin, actor, merchant, store, terminal, transaction, caseId))
        row?.let { Identity(it.evidenceId.toString(), it.requestId.toString()) }
    }

    fun prepare(origin: String, actor: String, merchant: String, store: String,
                terminal: String, transaction: String, caseId: String, evidenceId: String): Identity =
        synchronized(lock) {
            val exact = scope(origin, actor, merchant, store, terminal, transaction, caseId)
            val row = journal.prepare(exact, uuid(evidenceId))
            Identity(row.evidenceId.toString(), row.requestId.toString())
        }

    override fun close() {
        synchronized(lock) { journal.close() }
    }
}
