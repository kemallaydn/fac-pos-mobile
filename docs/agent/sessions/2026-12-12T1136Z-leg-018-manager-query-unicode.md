# POS-INT-011 / LEG-018 | Optional manager catalog query

## STARTED 2026-12-12T11:36:05Z

Codex via GitHub. Branch `fix/leg-018-manager-query-unicode-20261212` starts at verified mobile main e95c8ec9a42d7bb5a5a708021458defe5c18a769. No local checkout or pre-existing working changes. Refs #79, #327 and kemallaydn/fac-pos-backend#101. Resumed from [terminal search checkpoint](2026-12-12-leg-018-search-unicode.md) on #402. Reviewed project rules, current catalog UI, HTTP client, Java list/search service and contracts. Frozen mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718 src/screens/Home/Small/index.js uses categoryNo and product barcode. This input validation is a FAC POS contract correction, not evidence of device parity.

- Mobile #402 a1bf07ac70d11ff4eeb3915339a591a1987a02d1: JS 48968871313 SUCCESS (1919/1919 Jest), source 48968871354 queued. #400 b4e348ddb2b6f7f551a19c6b8c33bbdda7ffa57d and #401 b50e04ce90f3b77730da006eefd6b5c0464ae7e2 source SUCCESS, JS pending, #401 Android running. Do not stack the manager change on unmerged #402. Recheck current main before integrating its validator and opening a PR.
- Backend #290 bb4c1b8a7fd3a9386ed752a9fd964c2f48748fca: Verify 48968452123 SUCCESS (955 tests), merged to d27ba12e1ed24c93f0d52da9160052c8896a9fe5, main Verify 48969382421 pending. #289 56d604e7db7b2327a9c0e9dcd9e33c5ebe44a68d: first Verify interrupted by runner disk exhaustion, retried 48966970038 after #290 success, now running.
- Reproduce invalid C1/UTF-16 input reaching the optional manager catalog request path, cover HTTP and admin controls (including same-event Enter), keep optional blank and one-character searches, trimmed UI text, scope, pagination and 64 UTF-16 unit limit. Focus on InternalCatalogListPanel, PosApiClient, tests and project status. No API change, catalog publication, transaction, device or release authority. Real staging and device acceptance remain open.

## IN_PROGRESS 2026-12-12T11:38:19Z

- Start commit 8fdc6fcccd2f9d36ae82127f8c30df594c2be897. Added manager HTTP and UI Jest regression cases for both roles. On verified #402 client the new Node regression reproduced two unwanted synthetic transport calls for U+0080/U+009F and two raw URIError failures for lone surrogates. Original terminal tests 6/6 PASS, expanded suite first 7/8.
- Local validator + panel changes and Node contract pending integration with #402. Node 24.24.0 with --experimental-transform-types --test tests/pos-internal-search-contract.test.mjs now 8/8 PASS using a synthetic transport. Full local Jest, Android, device and staging NOT RUN. Next verify #402, reconcile intervening main changes and publish only the manager delta.
