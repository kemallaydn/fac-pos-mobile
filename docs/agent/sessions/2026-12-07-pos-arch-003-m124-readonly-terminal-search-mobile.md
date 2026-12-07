# FAC POS Mobile | POS-ARCH-003 M1.24 read-only INTERNAL terminal search panel

State: STARTED 2026-12-07. Actor: connected ChatGPT GitHub, no local checkout.
Repository: kemallaydn/fac-pos-mobile. Branch: feat/pos-arch-003-m124-internal-terminal-search-panel. Mobile main start: 90de1d3cc3d16ab2b278979300a659a17c35fef4.
Backend main start: 1ce04384c525fa4f6425ffaf6a1b408b4d72f764.
Backend #247 + mobile #356 exact SHA checks SUCCESS and merged; both post-merge main CI IN_PROGRESS/QUEUED at start. Both repositories had 0 open PRs.
Refs mobile epic #327, backend epic #178. Primary product objective: voluntary identity-only search by description, SKU and exact barcode from Kasa for authenticated operator with server-authorized merchant/store and currently eligible selected terminal. Existing styles and screen structure; no automatic fetch, no sales/basket mutation, no price, stock, tax or payment.
Acceptable implementation: small read-only child panel under CatalogPanel verified terminal condition, using already merged strict optional PosApiClient.searchInternalCatalog with no-store query, pagination max20, explicit empty/disabled/denied/error states, old-response/session/terminal/foreground/scope fencing and no retry or provider fallback.
Keep backend catalog feature default OFF; if 404 show unavailable and do not infer pricing or show stale rows. No new API provider/feature flags, no transactional/financial rights, no fiscal/Android/scanner/staging approval.
Local TS/ESLint/Jest/Android NOT RUN; exact-head mobile JS (TS/ESLint/Jest/HTTPS), Source Contracts CI and code review mandatory before squash. Real Android/device/operator/staging NOT RUN.
NEXT: implementation + Jest regression tests, PR, CI, only merge on completed green.

## CHECKPOINT | IN_PROGRESS | 2026-12-07

- New `InternalTerminalSearchPanel.tsx` voluntary, read-only identity search in existing Kasa only with server-selected eligible terminal; backend still re-authorizes. Mounted in `CatalogPanel.tsx` next to separate identity draft operations (no basket callback).
- Explicit no-store GET via merged `searchInternalCatalog`, 20 max/page, bounded text, no pricing/stock/money. Query/session/token/terminal/background and stale callback fencing; negative denied/offline/disabled and duplicate page behavior; no auto-query.
- Added `__tests__/InternalTerminalSearchPanel.test.tsx` tests. PROJECT_STATUS updated. Local tests NOT RUN; exact-head mobile JS/TypeScript/ESLint/Jest/HTTPS and Source Contracts SUCCESS required before merge. No physical device/staging/provider/financial acceptance.
- NEXT: open PR, inspect CI, fix any failure, SHA-locked squash only green.

## CI repair | 2026-12-07

- Old PR HEAD `08c739ff1aebed0d8be01ae64fe20d7ed03996ce`, JavaScript baseline [#47897323618](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/47897323618) **FAILURE**: TypeScript PASS, ESLint PASS, Node source contracts PASS; Jest 99 suites, 98 PASS, 1 FAIL; 1265 tests, 1260 PASS, 5 FAIL. All 5 failures arose from 4 positive row-existence assertions (light/dark share one) using `findAllByProps` and expecting exactly one match; React Native test-renderer returns both the wrapper and host for one logical row.
- Repaired ONLY four successful-display test expectations to require at least one matching UI node; exact zero-row negative assertions, failed scope and duplicate-product protections retained. No production code/flag or sale/financial authority changed.
- Old failure is superseded: NEW exact PR HEAD JavaScript TypeScript/ESLint/Jest/HTTPS and Source Contracts BOTH completed SUCCESS mandatory before SHA-locked squash. Local Node/Android/staging/physical device/operator NOT RUN.
