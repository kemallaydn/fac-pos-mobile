# POS-INT-009 | LEG-145 backend source fixture proof into Mobile canonical matrix | START

| Field | Live verified GitHub evidence |
| --- | --- |
| Agent/tool | ChatGPT via connected GitHub source API |
| UTC | 2026-11-29T14:02:17.237Z |
| Status | STARTED |
| Repo / branch | kemallaydn/fac-pos-mobile / docs/leg-145-backend-fixture-proof-sync |
| Mobile main | ad0a2178b25f05a9a67a8cd1fcc1b02dbde04c12 (LEG-075 mobile #223 merged; exact-head 377/377 Jest, two CI checks PASS) |
| Backend main | 868a8783e2ad0567cc2c4219f05eead45bd09efd (LEG-145 backend #172 merged) |
| Backend exact tested PR HEAD | 570950cfa221f9e174ca3b0afdbe78d661bfda96 |
| Backend exact test evidence | FAC POS Backend Verify #46268472420 Java25/Maven/PostgreSQL16 Testcontainers SUCCESS, 511 tests, 0 failures/errors/skips, BUILD SUCCESS |
| Repo open PRs at start | Mobile 0 / Backend 0 |
| Linked backend issue | https://github.com/kemallaydn/fac-pos-backend/issues/147 (LEG-145 OPEN) |
| Backend source PR | https://github.com/kemallaydn/fac-pos-backend/pull/172 |
| Frozen read-only source | mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/utils.js |
| Mandatory reading | AGENTS.md -> AI_HANDOFF.md -> SESSION_STATE.md -> docs/agent/SESSION_PROTOCOL.md, exact source & tests GitHub |

## Observed discrepancy

Backend `docs/legacy-parity/FEATURE_MATRIX.md` LEG-145 is P following verified backend #172; the Mobile canonical 145-row `docs/legacy-parity/FEATURE_MATRIX.md` still marks LEG-145 N. Backend `docs/LEG_145_TENDER_GOLDEN_FIXTURES.md` and source tests explain the **partial test-only scope**: ten observed legacy UI type codes, `spentHopiPay` conflict, parseFloat/round/fallback, exact integer minor unit, 0.10+0.20, split, max long, overpayment, wrong currency/scale, UNKNOWN prevents second charge; CASH/CARD are the only dormant proposed methods. No provider authorization.

## Only approved bounded work

- Docs-only canonical Mobile matrix LEG-145 N->P **backend fixture/source partial only** with exact merge SHA + verified 511 tests.
- Append-only Mobile PROJECT_STATUS, IMPLEMENTATION_PLAN, session checkpoint; link backend issue #147 OPEN. Do not modify TypeScript app, Java or native code, current auth, PSP/TMS/fiscal/checkout, real payment, SQL, migration, SDK or feature flag.
- Preserve Mobile LEG-075 P partial source from independently merged #223; do not claim this covers real HopiPay provider or resolves 11/13.
- Physical scanner/terminal, Android, PSP, fiscal, real price/tax/store policy, signed provider fixtures, independent security, staging E2E NOT RUN. Source-only tests cannot close issue #147.
- Merge gate: both exact current Mobile PR HEAD `POS Mobile JavaScript baseline verification` and `POS Mobile source contracts` completed SUCCESS, and PR mergeable. Local Node/Android tests NOT RUN through connected GitHub source API.

## NEXT
1. Commit START record.
2. Sync canonical matrix/status/plan on this branch; open docs-only PR.
3. Verify both exact-head CI jobs and merge only green; keep #147 OPEN and leave a durable handoff.

## DURING checkpoint | 2026-11-29T14:02:48.018Z | Docs-only source sync committed, PR ready

- Canonical `docs/legacy-parity/FEATURE_MATRIX.md` LEG-145 N→P **backend test-only partial**. Preserved Mobile LEG-075 P separate HopiPay 11/13 conflict; do not equate legacy UI codes with approved provider APIs. Exact backend PR #172, tested HEAD, Java25/Maven/PostgreSQL16 511/511 SUCCESS and merge SHA linked.
- Append-only Mobile PROJECT_STATUS.md and IMPLEMENTATION_PLAN.md document same source-only nuance and external blockers. No TypeScript/Java/native/HTTP/SDK/financial runtime code changed in this branch.
- Pre-PR latest commit `c6995d48072eda81794c5a48f8c6209d55038e48`. Only 4 docs including this session note.
- Tests locally NOT RUN, require exact-head two Mobile workflow SUCCESS and mergeability. Keep Backend LEG-145 #147 OPEN for signed provider, PSP/TMS/fiscal/physical/staging/security acceptance.
- NEXT: open PR refs backend #147, check both current-head mobile CI, squash only after green and no conflicts. Any changes in backend/main or PR need revalidation.
