# FAC POS Mobile Session | B1.21 manager stock count observation proposal

- UTC date: 2026-12-06, state STARTED; ChatGPT connected GitHub, no local worktree.
- Branch feat/pos-arch-003-stock-count-submit-mobile-20261206 from exact mobile main b572008beac9d08232018545bcf99bfa434d9719.
- Parent mobile #327, backend #178. Read-only historical stock observations #350 and unit proposals #351 have been merged in green CI. Backend #242 default-OFF stock observation POST is OPEN, reconciled after #243, exact-head CI pending; backend #244 unit creation POST OPEN, and mobile #352 unit creation form OPEN (separate branch).
- Goal: select only a server-listed active product, explicitly fetch and choose an UNVERIFIED same-merchant unit proposal, enter integer quantityAtoms 0..1e12, submit exactly one append-only default-OFF observation POST. Strict merchant/store/product/unit/quantity/status checks; unknown/write failure locks replay. Manual only; no live inventory.
- Explicit non-goals: approved units, certified scale, sellable/current/reserved stock, price, tax, quote, checkout, fiscal/payment, provider/ERP or flag activation. Real Android/staging/scanner/scale NOT RUN.
- Local JS/TypeScript/Jest/ESLint NOT RUN. Require exact-head JS + Source Contracts success and backend #242 verified main merge, plus conflict review with mobile #352 before squash.
- Next: typed API, manager product row UI and tests, status and handoff, PR.

## 2026-12-06 checkpoint | PAUSED_CI

- Source: `PosApiClient.ts` strict `proposeInternalStockObservation` POST/201 no-store and typed route, `InternalStockObservationCreatePanel.tsx` explicit merchant unit GET/select + integer atom input + append-only POST. `InternalCatalogListPanel.tsx` product-row selector shows form only for trusted server-loaded product, invalidates selected panel on search/scope and closes only the matching old product to prevent stale callback closing newer form.
- Tests: `__tests__/InternalStockObservationCreateClient.test.ts`, `__tests__/InternalStockObservationCreatePanel.test.tsx`, parent `__tests__/InternalCatalogListPanel.test.tsx`. `PROJECT_STATUS.md` updated.
- Last implementation SHA before checkpoint: `ee9785c856daad2122a0a448328820f8bd8bb4cb`.
- No local TypeScript/ESLint/Jest/Android or real scale/merchant/staging: NOT RUN. Exact mobile PR HEAD JS/Source Contracts success required; backend #242 must be merged first. Backend branch `cca4e64a3a4fc73445b71bbf62640e698e9d052d` reconciled after #243, new Verify #47661499060 queued. Backend #244 unrelated unverified unit POST running, mobile #352 its form testing.
- No physical inventory quantity, approval, reserved/sellable stock, merchant tax/price or checkout payment authority. Unknown financial/write states have no automatic retry.
- NEXT: open PR, check exact-head CI and fix failures; wait backend #242 successful merge, reconcile mobile #352 if it merges first; only then squash merge source.
