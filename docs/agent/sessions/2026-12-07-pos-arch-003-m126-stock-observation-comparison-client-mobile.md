# POS-ARCH-003 M1.26 | Unverified store count observation comparison mobile client

State PAUSED_CI, UTC 2026-12-07. Agent ChatGPT GitHub connected editor, no local checkout.
Repository: kemallaydn/fac-pos-mobile; branch feat/pos-arch-003-m126-unverified-stock-count-comparison-client; main at start a65ebeb078000b38587ad0ad112a8221820c5c66.
Backend main at start 1ce04384c525fa4f6425ffaf6a1b408b4d72f764.
Open PRs mobile 0; backend #248 HEAD f8d059b5068bcc7da91c7ffd074c5e80168da5b7 in full PostgreSQL16/Testcontainers CI. Linked issues mobile #327 / backend #178; outside issuer/tax policy #207 OPEN.

Goal: strict typed, opt-in mobile admin **read-only transport client** matching proposed default-OFF backend #248 GET /api/v1/internal-stock-count-proposals/compare. Exact merchant/store, distinct fromId/toId with bearer, no-store. Accept only matching scope IDs, valid proposed unit/product IDs, integer count atoms <=1e12, signed mathematical delta to-from, status COMPARISON_ONLY_UNVERIFIED. Any unknown extra fields, price, inventory/availability/reservation/approved-unit fields fail closed. No automatic retry or alternate provider. No UI hookup until independent signoff.
Existing stock observation submit/list and Kasa/Basket remain unchanged. No financial permissions, runtime flag changes, production inventory, price, payment, fiscal, provider, Android/device acceptance.

Local TS/ESLint/Jest/Node/Android NOT RUN. Mobile both exact HEAD CI workflows SUCCESS and backend #248 full Java25/PostgreSQL16 CI SUCCESS and merged FIRST required before any merge.
NEXT: code and Jest + Node24 source-contract tests, PR and exact head CI, merge only after backend dependency and both green.

## CHECKPOINT | IN_PROGRESS | 2026-12-07

- Commit `2eb4cf2e2797a99bb171dd97e622bf416e7b01a8`: opt-in `compareInternalStockObservations` API with strict scope and signed delta decoder, GET/no-store, no mutations or UI.
- This commit adds Jest positive/negative and Node24 synthetic-transport source contract, API_CONTRACTS.md/PROJECT_STATUS.md, checkpoint. No Kasa, enabled stock, price, fiscal, payment or provider changes.
- Backend #248 HEAD `f8d059b5068bcc7da91c7ffd074c5e80168da5b7` in full PostgreSQL CI at checkpoint, do not merge mobile until full green/backend merged.
- Local tests NOT RUN. NEXT: open PR; check both exact HEAD CI, repair if needed, backend first.

## PAUSED_CI | 2026-12-07

- Backend #248 exact head `f8d059b5068bcc7da91c7ffd074c5e80168da5b7` full FAC POS Backend Verify [#47899182329](https://github.com/kemallaydn/fac-pos-backend/actions/runs/47899182329) completed SUCCESS (Java25, pure unit, PostgreSQL16 Testcontainers), SHA-locked squash MERGED to backend main `5604cd921a77aa824fe1932b3c08c604509a42ce`. Dependency gate satisfied; feature remains default OFF.
- Mobile initial PR HEAD `2fa8e722e7a62dbe44bfc4eccb3770b1b9c1d850` [#358](https://github.com/kemallaydn/fac-pos-mobile/pull/358), mergeable, JS baseline [#47899671988](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/47899671988) QUEUED, source contracts workflow NOT TRIGGERED when checked; NO SUCCESS may be inferred. This documentation checkpoint updates backend merged status, so use the NEW HEAD and its NEW exact-head workflows after commit.
- Changed: opt-in typed strict comparison client, Jest and Node24 synthetic HTTP response tests; no UI, price, available stock, inventory writes, reservations, payment, external provider or production flag. Real Android/physical device/staging/operator and local tests NOT RUN.
- NEXT 1: Verify new PR HEAD both mobile JavaScript baseline and Source Contracts completed SUCCESS; inspect failing logs and repair if necessary.
- NEXT 2: Recheck mobile main/base and PR conflicts; only SHA-locked squash merge if both CI green.
- NEXT 3: Check postmerge main CI and leave completed handoff PR comment. Keep backend #178/mobile #327/issuer #207 open.

## Additional source-contract tests + CI retrigger | 2026-12-07

- Previous current PR head `95a70016c1b51b521bd9f5a417459ede778c57db`: GitHub Actions returned no workflow runs/check-runs for this SHA. Old initial-head JavaScript run [#47899671988](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/47899671988) remained QUEUED without jobs; neither a success nor a test failure. Workflows both enabled and still target self-hosted `macOS, ARM64, fac-pos-mobile`; connected GitHub access cannot read runner administration.
- Extended independent Node24 actual-client synthetic transport contract with positive **reversed signed difference** and exact -1e12 boundary. No change to request/response runtime code or business financial behavior. Also corrected stale status in API_CONTRACTS.md for previously merged backend #247 and the Node test header for merged #248.
- This source-and-doc commit retriggers `pull_request.synchronize` if GitHub processes workflow events. Require NEW exact-head JavaScript baseline with TypeScript/ESLint/Jest/HTTPS and Source Contracts completed SUCCESS before squash; do not treat old green main runs as this PR proof.
- Backend #248 merged; independent backend test-only PR #249 had a 0-job startup_failure and has a follow-up test commit. No live inventory/approved unit/category/price/payment/physical device evidence.
