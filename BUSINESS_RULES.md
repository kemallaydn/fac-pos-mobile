# Mobile business rules (evidence and target)

## Observed in legacy code
- Login checks responseHeader.status.successful after a request containing store/pos context.
- Product getItem scans have remote and native DB lookup paths.
- Cart/payment screen supports multiple tenders, point campaigns and discount totals.
- Payment finalization considers paid vs due amounts, change, threshold-based e-archive details and transaction logging.
- POS provider status checks vary: processStatus and responseHeader.responseStatus.successful.
- Transaction log success can be TMS_0000; receipt print happens in a later branch.

## Required design invariants (not yet implemented)
- Provider approved != sale posted != receipt printed != synchronized.
- Screen restarts must not erase an approved or unresolved financial operation.
- Each sale has stable merchant/store/terminal IDs, transaction ID and idempotency key, propagated to backend.
- Retry only idempotent *recording/status* calls; never charge again without status reconciliation.
- All financial amounts have explicit unit/currency and a consistent rounding policy.
- Refund, cancel and split tender need separate state machines and authorization checks.
- Register journal/outbox uses durable local storage, not AsyncStorage Redux persistence.

## Open questions
- Payment device SDK eligibility/certification.
- Exact error semantics for each provider, cancellation windows, split tender rounding.
- Fiscal receipt order and invoice requirements.
- Who owns offline stock truth, sync conflict rules and active shift/closure state.
