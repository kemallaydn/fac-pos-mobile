# LEG-014 | Fresh result identity and stale callback fencing

State: STARTED
Started UTC: 2026-12-09T13:21:15.543Z
Last checkpoint UTC: 2026-12-09T13:21:15.543Z
Agent: ChatGPT / connected GitHub tools (no local checkout)
Repo: `kemallaydn/fac-pos-mobile`
Branch: `feat/leg-014-picker-result-epoch-20261209`
Observed mobile main: `fc200770d6ab78d92be5975d6bedabd994b36430`
Observed backend main: `4f025cbad053b70dd3f4f837a9eeea402f996369`
Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/80
Resumed from: merged mobile PR #369, successful exact-main workflows #48305399162 and #48305398883.

## START / baseline
- Open PRs: 0 mobile / 0 backend. Both current `main` workflow gates complete SUCCESS (backend #48304832163; mobile #48305399162 and #48305398883).
- Frozen legacy reference: `mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/AutoCompleteModal/index.js`. Local filter, selected ID, explicit confirm and direct select observed. No verified legacy arrow/Android scanner acceptance.
- Current `InternalCatalogResultPicker` keeps selected/focused IDs across new `products` props if an identical ID remains; captured callback can select from a now stale result-set closure. Existing regression only covered removal of an ID.
- Goal: tie local preview/focus to monotonically changing result-set generation, including A→B→A and same-ID replacement, without changing the terminal-scoped backend request or query behavior. Add focused light/dark Jest regressions.
- Expected paths: `src/features/catalog/InternalCatalogResultPicker.tsx`, `__tests__/InternalCatalogResultPicker.test.tsx`, `PROJECT_STATUS.md`, this session.
- Tests at START: no local checkout/Node available through connected GitHub editor, NOT RUN. Require exact PR HEAD JavaScript/TypeScript/ESLint/Jest/HTTPS and Source Contracts completed SUCCESS before SHA-locked squash.
- Remain blocked: official approved pricing/stock/tax/quote and PSP/TMS/fiscal/device certification. No money, provider, flags, database, or backend changes.

## Next
1. Implement result-set epoch and stale callback guards.
2. Add regression tests for same-ID content substitution and A→B→A results; document partial acceptance.
3. Open PR, verify exact-head workflows and merge only after success.

## CHECKPOINT 2026-12-09T13:22:14.891Z | PAUSED_CI
- Code `src/features/catalog/InternalCatalogResultPicker.tsx` commit `defbe12264724f48adf0f4a8d6067aa378bd7086`: monotonic result-array epoch, focus/selection bound to current epoch, older native event callbacks invalidated.
- React regression `__tests__/InternalCatalogResultPicker.test.tsx` commit `49ba7fa85a3ef081d6f077b000ba30a1018ff263`: light/dark same-ID content revision, captured Enter/touch/arrow events, A→B→A restoration and fresh selection.
- Documents: `docs/legacy-parity/BEHAVIOR_AND_CONTRACTS.md` commit `aa6cc7709a83cb74913048bad9a4a8f56d1f5bc6`, `PROJECT_STATUS.md` commit `3c46c377e1b0bdada5ffb756d55d729d7db8e4a1`; LEG-014 stays partial/open.
- Local Node/Android and staging NOT RUN; exact-head TypeScript/ESLint/Jest/HTTPS and Source Contracts MUST complete SUCCESS before merge.
- This scoped work changes only local display/keyboard state and tests, not auth, backend, finance, stock or provider code.
- Next: open PR, verify current PR head and full CI results, safe squash only after success.

## CHECKPOINT 2026-12-09T13:24:44.962Z | TEST ASSERTION REPAIR / PAUSED_CI
- PR: https://github.com/kemallaydn/fac-pos-mobile/pull/370.
- Previous exact-head source-contract run #48311570543 SUCCESS. JS run #48311570345: TypeScript PASS, ESLint PASS, Jest 1539 PASS / 2 FAIL. Both failures came from the NEW light/dark test assertion searching for `Yalnız kimlik önizlemesi: Elma` in JSON-stringified React rendered Text; the renderer stores prefix and product name as separate child strings. This does **not** establish a product behavior failure.
- Corrected NEW test to join actual `Text.props.children` fragments before comparing the precise selection caption: test fix commit `367bc0159c8584f9fd4c4433ab7fc94224662b10`. Production picker code unchanged since `defbe12264724f48adf0f4a8d6067aa378bd7086`.
- Prior JS result was FAILURE and is not a merge authorization. New exact PR HEAD after this checkpoint requires both JavaScript/HTTPS and Source Contracts SUCCESS before SHA-locked squash.
- Android hardware/terminal staging and payment/price/stock/PSP/fiscal gates remain NOT RUN / NOT APPROVED. LEG-014 #80 stays OPEN.
