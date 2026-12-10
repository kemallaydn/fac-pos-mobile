package com.facposmobile.recovery

import android.content.Context

/** Scope normalization only, never a server authorization boundary. */
internal class CategoryReviewSubmissionAdapter(context: Context) {
    private val journal = CategoryReviewSubmissionJournal(context)

    private fun scope(origin: String, actor: String, merchant: String, store: String) =
        CategoryReviewSubmissionJournal.Scope(SaleRecoveryScopeFactory.originHash(origin),
            SaleRecoveryScopeFactory.uuid(actor), SaleRecoveryScopeFactory.uuid(merchant),
            SaleRecoveryScopeFactory.uuid(store))

    private fun target(category: String, version: String, decision: String):
        CategoryReviewSubmissionJournal.Target {
        require(version.matches(Regex("0|[1-9][0-9]{0,11}")))
        return CategoryReviewSubmissionJournal.Target(SaleRecoveryScopeFactory.uuid(category),
            version.toLong(), CategoryReviewSubmissionJournal.Decision.valueOf(decision))
    }

    fun pending(origin: String, actor: String, merchant: String, store: String) =
        journal.pending(scope(origin, actor, merchant, store))

    fun prepare(origin: String, actor: String, merchant: String, store: String,
                category: String, version: String, decision: String) =
        journal.prepare(scope(origin, actor, merchant, store), target(category, version, decision))

    /** Trusted coordinator only, after fresh authorization and an exact receipt GET. */
    fun observe(origin: String, actor: String, merchant: String, store: String,
                category: String, version: String, decision: String, request: String) {
        val requestId = SaleRecoveryScopeFactory.uuid(request)
        require(requestId.version() == 4 && requestId.variant() == 2)
        journal.observe(scope(origin, actor, merchant, store),
            CategoryReviewSubmissionJournal.Pending(target(category, version, decision), requestId))
    }

    fun close() = journal.close()
}
