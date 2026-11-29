# LEG-075 | Legacy HopiPay 11/13 inconsistent UI/payment routing evidence | START

| Field | Verified GitHub/source |
| --- | --- |
| Agent | ChatGPT through connected GitHub source API |
| UTC | 2026-11-29T13:58:21.942Z |
| Status | STARTED |
| Repo / working branch | kemallaydn/fac-pos-mobile / test/leg-075-hopipay-code-conflict |
| Mobile main at START | 798a14c40604af530aa4514214540686ebacff64 |
| Backend main at START | 2fdae10f77fd6eab67859255a729ce3dda98cdb6 |
| Open PRs | Mobile 0; Backend #172 test-only LEG-145 on HEAD 570950cfa221f9e174ca3b0afdbe78d661bfda96 |
| Backend #172 exact-head CI | FAC POS Backend Verify #46268472420 in progress PostgreSQL Testcontainers; not yet eligible for merge |
| Legacy parity issue | https://github.com/kemallaydn/fac-pos-mobile/issues/115 (LEG-075; remains OPEN) |
| Frozen read-only source | kemallaydn/mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/utils.js |
| Instructions read | AGENTS.md -> AI_HANDOFF.md -> SESSION_STATE.md -> docs/agent/SESSION_PROTOCOL.md, both repos live PR/CI, legacy source |

## Precisely observed legacy sources

- `paymentTypes.spentHopiPay.type` at pinned utils.js line 226 = **13**.
- `checkInput` switch at line 798 has **case 11** -> `show(35)` (HopiPay UI modal). No `case 13` in that switch.
- `addPayment` at lines 872–875 dispatches `addPaymentHopiPay` when **type === 13**, not 11.
- `handleHopiPayment` at line 1498 defaults `type=13` and calls legacy provider `startPaymentX`. These are source observations, NOT an approved live provider contract. Dynamic `getRealType` and setting-based mappings are not independently verified by provider/financial fixtures.
- Legacy `checkInput` falls back to `createMoneyBack=true` when `find(paymentTypes, ...)` misses a code. Treat that as another *unapproved* source ambiguity, not a rule to reproduce.

## Source-only safe slice

- Persist a typed and intentionally dormant **read-only characterization** of the four observed code paths, including exact pinned file/line numbers. Expose only an immutable `CONFLICT` assessment; **never** emit an enabled provider/payment route, translate 11->13 or permit recording/charging from these values.
- Add Jest regressions for 11/13 mismatch and any non-numeric/unknown codes to stay blocked; distinct Hopi points 10 must not be confused with HopiPay.
- Update docs/design, matrix LEG-075 N→P *only source characterization partial*, append-only PROJECT_STATUS/IMPLEMENTATION_PLAN; no live checkout, PSP/TMS/fiscal, financial routing, HTTP, native SDK, database or payment flags.
- Keep linked issue #115 OPEN until approved signed provider evidence, exact allowed code, voucher/reversal/fiscal and staging physical E2E are reviewed. No fabricated equivalence between 11 and 13.
- Local Android/Node tests NOT RUN via source connector. PR merge gate: exact-current-head POS Mobile JavaScript baseline verification AND source contracts SUCCESS, no conflicts. Backend #172 CI independent and MUST NOT be borrowed.

## NEXT
1. Commit this START file before code.
2. Add dormant typed evidence, Jest tests and docs, open PR refs #115.
3. Review exact HEAD CI and merge only on green; then check Backend #172/test-on-head and sync LEG-145 only after confirmed backend merge.

## DURING checkpoint | 2026-11-29T13:59:30.453Z | Source changes ready for review and exact-head CI

- Dormant `src/features/legacy/legacyHopiPayCodeEvidence.ts`: immutable pinned source inventory `paymentTypes=13,checkInputModal=11,addPayment=13,handleHopiPaymentDefault=13`, plus distinct Hopi points 10. `inspectLegacyHopiPayCode` is fail-closed: 11/13 `CONFLICT_BLOCKED`, other safe integers `OTHER_UNVERIFIED_CODE`, NaN/string/fractional/negative/unknown `INVALID_CODE`; **all** flags `paymentAllowed:false,providerApproved:false`. Not wired into any active screen/provider/API.
- New `__tests__/Leg075HopiPayCodeConflict.test.ts`: pinned SHA/source exact path and code assertion, conflicting dispatch/map/reducer, 11 and 13 both quarantined, distinct points/unknown, string coercion and NaN fail closed. Source-only evidence, not live payment or provider approval.
- `docs/design/LEG_075_HOPIPAY_CODE_CONFLICT.md`: direct legacy source lines and external blockers. Canonical 145-row `docs/legacy-parity/FEATURE_MATRIX.md` LEG-075 N->P **source characterization only**; append-only mobile PROJECT_STATUS and IMPLEMENTATION_PLAN.
- Latest pre-PR commit `46c6750880abb1671ad1dfb58ff948c3b3ef3e98`; no live payment, SDK, token, native, financial HTTP, fiscal, outbox, database, UI route or feature flag changes. Local Node/Android/PSP tests NOT RUN via connector.
- Backend parallel LEG-145 #172 exact HEAD 570950cfa221f9e174ca3b0afdbe78d661bfda96, Verify run 46268472420 IN_PROGRESS at PostgreSQL integration test, not eligible for merge. Source proof will be synced to Mobile canonical LEG-145 only after independently green backend #172 MERGED.
- NEXT: open Mobile PR refs #115, inspect both exact-current-head Mobile CI workflows, fix red or squash only if both SUCCESS and PR mergeable. Keep issue #115 OPEN until signed/provider/physical/security accepted.
