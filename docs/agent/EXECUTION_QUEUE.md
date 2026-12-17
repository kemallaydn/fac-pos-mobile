# Current execution queue and issue implementation standard

Snapshot 2026-12-17; live issues and code supersede this list. Partner: https://github.com/kemallaydn/fac-pos-backend/blob/main/docs/agent/EXECUTION_QUEUE.md.

## Priority and boundaries
1. P0 internal catalog, unit identity, authorized pricing and stock evidence: [backend #178](https://github.com/kemallaydn/fac-pos-backend/issues/178) (closed historical epic, not activation evidence) / [mobile #327](https://github.com/kemallaydn/fac-pos-mobile/issues/327) (open). Inspect current implementation and linked PRs; do not repeat completed source work. Proposed units, price and observations are not certified live inventory or sale authority.
2. P0 safe basket and draft lifecycle, scope and restart recovery; server owns price/tax/stock and transaction decisions. No client guesses or automatic payment retry.
3. P1 sale/payment/refund/fiscal and device acceptance only after explicit applicable authority, verified contracts and hardware. Keep default-off gates closed; external ERP/PMS/HYBRID sourcing withdrawn 2026-12-05.
4. P1 responsive cashier UX, accessibility and physical device/staging evidence; P2 measured performance and release readiness. Priorities are planning guidance, not approval to activate financial features.

## Mandatory per-issue implementation brief (before coding)
Record in issue or linked session: exact issue ID and objective; current source paths and merged PR evidence; observed legacy behavior (pinned source), approved vs proposed rules; actors, merchant/store/terminal scope; inputs, outputs, state transitions, errors and invariants; backend/mobile ownership and dependency order; API request/response/status compatibility; schema/index/transaction/idempotency impact or explicit none; UI loading/empty/denied/error/unknown/restart states; unit, integration, race, authorization and rollback tests; device/provider/staging gates; explicit non-goals and acceptance checklist. Never invent unconfirmed business rules. If blocked, record missing evidence and move to an independent issue. Partial PR uses Refs, not Closes. Close only after all issue-specific acceptance is proven.

## Navigation
Read root AGENTS.md, AI_HANDOFF.md, SESSION_STATE.md, ARCHITECTURE.md, BUSINESS_RULES.md, API_CONTRACTS.md, IMPLEMENTATION_PLAN.md and docs/legacy-parity/FEATURE_MATRIX.md. Use main links for current docs, pinned commits only for historical evidence. PROJECT_STATUS.md is historical; newest entries first. For large histories use feature ID search, then inspect source and CI. Update root snapshot at stable milestones, not every parallel branch. Documentation-only direct main exception on 2026-12-17 was explicitly authorized; normal code changes still require exact-head CI.

## Issue inventory and implementation briefs

- [Open issue inventory (96 on 2026-12-17)](OPEN_ISSUE_INVENTORY.md)
- [Issue-by-issue implementation briefs, split by module](issue-briefs/README.md)
- [Current and historical architecture](../architecture/CURRENT_AND_HISTORICAL.md)
