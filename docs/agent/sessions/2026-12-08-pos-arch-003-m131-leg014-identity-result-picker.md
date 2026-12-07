# POS-ARCH-003 M1.31 | LEG-014 local read-only identity result picker

## START | 2026-12-07T22:38:50.189Z | STARTED

- Repo: `kemallaydn/fac-pos-mobile`, branch `feat/leg-014-internal-identity-local-search-picker`; mobile main `ddedb0f06ad9a93dcf605540e3a280a04f740182`, backend main `657499133b823ce84a64bd59aeaf4b8cc4bafa89`.
- Both repos had zero open PRs. Latest mobile exact-main JavaScript #47934161483 SUCCESS (1367 Jest) and Source Contracts #47934161688 SUCCESS; backend main Verify #47923383895 SUCCESS. These are baseline runs, not tests for this branch.
- Issue: [LEG-014 #80](https://github.com/kemallaydn/fac-pos-mobile/issues/80), source `mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/AutoCompleteModal/index.js` (read-only, observed input filtering and selected ID with explicit selection or direct select). Legacy caller-side and hardware behavior not independently verified.
- Goal: existing privileged terminal-scoped internal **identity-only** search results receive optional **on-device-only** text filtering, arrow-key focus and Enter/touch selection preview with no extra API call and no basket/sale mutation. Respect existing strict search/terminal/session/scope invalidation; no auto-request on typing. Selection is only a local preview, never a priced or authorized product.
- Expected changes: `src/features/catalog/InternalCatalogResultPicker.tsx`, `InternalTerminalSearchPanel.tsx`, associated Jest, `PROJECT_STATUS.md`, legacy behavior evidence catalog. Reuse existing catalog row testIDs and light/dark palette.
- Must NOT touch backend, approved pricing/tax/stock, checkout/quotes, payment, fiscal, provider, official unit conversion, flags or native devices. Verified catalog/provider and real hardware keyboard, tablet/accessibility/staging proof remains NOT RUN.
- Local worktree/Node/Android NOT AVAILABLE in connected editor; exact new PR head JavaScript (TS/ESLint/Jest/HTTPS) and Source Contracts must both SUCCESS before SHA-locked squash.
- NEXT: implement picker with unit+panel regression tests, update evidence+status, open PR, inspect exact-head CI, merge only if green.

## CHECKPOINT | IN_PROGRESS | 2026-12-08

- Committed read-only `src/features/catalog/InternalCatalogResultPicker.tsx`; mounted only under authenticated, manually loaded `InternalTerminalSearchPanel` verified rows. Local Turkish-aware filter + hardware arrow/Enter/escape and touch preview do not fire HTTP, basket or money calls.
- New `__tests__/InternalCatalogResultPicker.test.tsx` (pure light/dark/filter/keyboard/touch/selection/stale callbacks) and extended `__tests__/InternalTerminalSearchPanel.test.tsx` (no additional GET, query/role/terminal revocations).
- `docs/legacy-parity/BEHAVIOR_AND_CONTRACTS.md` records exact frozen legacy AutoCompleteModal's `options`, local `isDirectSelect`, callback/confirm/cancel, and explicitly notes **no observed old arrow-key handling**. `docs/legacy-parity/FEATURE_MATRIX.md` marks LEG-014 P (partial only); `PROJECT_STATUS.md` describes guardrails.
- Committed change sequence through `25f833e24b4249cb78961c1cc745bf41c5465208`. No local Node, iOS, Android, hardware, staging or operator tests run.
- NEXT: open PR; require JS/TS/ESLint/Jest/HTTPS and Source Contracts SUCCESS on exact PR HEAD before merging; keep LEG-014 #80 open for legacy caller/provider/hardware acceptance.

## CHECKPOINT | CI REPAIR | 2026-12-08

- PR [#362](https://github.com/kemallaydn/fac-pos-mobile/pull/362), initial HEAD `e7adb96e6c6acd5823d35e94258c7738d51bad43`:
  - [Source Contracts #47936582934](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/47936582934) SUCCESS.
  - [JavaScript #47936583159](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/47936583159) TypeScript PASS, ESLint PASS, Jest **1377/1378 tests PASS**; 1 test failed only because `JSON.stringify(selected.props.children)` traversed circular React Fiber. No read-only picker behavior regression observed in those logs.
- Fixed isolated test to assert `selected.props.children[0].props.children` strings rather than JSON-serializing React elements: commit `b9a780fbea691bcd5f4094a862ac1f6b788f452b`. Source components unchanged.
- NEXT: exact **new** head both JavaScript/Jest/HTTPS and Source Contracts SUCCESS, patch review, SHA-locked squash. Real Android, scanner hardware, verified catalog and legacy modal caller acceptance NOT RUN and still issue #80 OPEN.
