# POS-ARCH-003 M1.26 | Unverified store count observation comparison mobile client

State STARTED, UTC 2026-12-07. Agent ChatGPT GitHub connected editor, no local checkout.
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
