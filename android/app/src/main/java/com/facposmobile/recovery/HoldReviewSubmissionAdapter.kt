package com.facposmobile.recovery

import android.content.Context
import java.util.UUID

/** Native-only scope adapter. Intentionally unregistered: not a trust or payment boundary. */
internal class HoldReviewSubmissionAdapter(context: Context) {
    private val journal = HoldReviewSubmissionJournal(context)

    private fun uuid(raw: String): UUID {
        val parsed = UUID.fromString(raw)
        require(parsed.toString() == raw)
        return parsed
    }

    private fun scope(origin: String, actor: String, merchant: String, store: String):
        HoldReviewSubmissionJournal.Scope {
        // Reuse the canonical HTTPS and UUID policy rather than introducing a second parser.
        val base = SaleRecoveryScopeFactory.from(origin, actor, merchant, store, store)
        return HoldReviewSubmissionJournal.Scope(base.originHash, base.actorId, base.merchantId, base.storeId)
    }

    fun pending(origin: String, actor: String, merchant: String, store: String):
        HoldReviewSubmissionJournal.Pending? = journal.pending(scope(origin, actor, merchant, store))

    fun prepare(origin: String, actor: String, merchant: String, store: String,
                terminal: String, transaction: String, caseId: String, evidence: String):
        HoldReviewSubmissionJournal.Pending = journal.prepare(scope(origin, actor, merchant, store),
        HoldReviewSubmissionJournal.Target(uuid(terminal), uuid(transaction), uuid(caseId), uuid(evidence)))

    /** Only after an independent exact GET; no JS bridge exposes this operation. */
    fun observe(origin: String, actor: String, merchant: String, store: String,
                terminal: String, transaction: String, caseId: String, evidence: String, request: String) {
        journal.observe(scope(origin, actor, merchant, store), HoldReviewSubmissionJournal.Pending(
            HoldReviewSubmissionJournal.Target(uuid(terminal), uuid(transaction), uuid(caseId), uuid(evidence)),
            uuid(request)))
    }

    fun close() = journal.close()
}
