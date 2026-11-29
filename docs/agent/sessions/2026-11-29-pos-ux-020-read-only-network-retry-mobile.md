# POS-UX-020 | Read-only identity lookup connectivity feedback and manual retry

State STARTED; UTC 2026-11-29; branch feat/pos-ux-020-read-only-network-retry; mobile main b8e7133e3098bddc9fd05e830c742de7fbd8e375; backend main 952ca9c99d7b0dae546d489c5cece2ad83a05ad5, 0 open PRs in both repositories before this branch. Mobile main source/JS CI completed SUCCESS: #46283541153 and #46283541275.

Refs #161 LEG-139 network banner, #157 scanner-first, #164 market Kasa, #174 Fiyat Gör; source-only partial acceptance. Frozen legacy source mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js read: NetInfo.addEventListener updates connectionStatus and a Status banner renders storeOnline/storeOffline; native device connectivity is NOT server/catalog/terminal availability proof.

## Scope

Provide an accessible network-failure caution notice + explicit manual retry for identity-only lookup GET in CatalogPanel and PriceLookupPanel, only after PosApiFailure kind NETWORK_UNAVAILABLE or TIMEOUT. Retry is guarded by current trusted merchant/store/terminal/barcode/session, never an automatic action; Catalog quick-scan retry explicitly uses lookup(false) to prevent auto-add on a delayed retry. Preserve all existing notices, scanner input, testIDs, timeout/FORBIDDEN/401 semantics. Reset stale retry warning on selection, barcode edits, new request, auth/store/url transition and terminal reload. No global network status claim (no NetInfo in this source slice), no money/provider operations.

## Tests and acceptance

Light/dark Jest for both panels with request failure then manual retry success (no unintended onAdd, no payment), helper unit for errors and disabled button; exact current-head JavaScript and source contract CI completed SUCCESS before merge. Device offline/online, scanner, TalkBack/200% font, provider/staging E2E NOT RUN. No backend, price, tax, PSP, fiscal or native SDK enablement.

## DURING / source checkpoint
- Added pure `readOnlyIdentityRetryModel` recognizing only PosApiFailure NETWORK_UNAVAILABLE/TIMEOUT, with original session, trusted store, URL, terminal and barcode ownership predicate. Shared `ReadOnlyIdentityNetworkNotice` uses PosNotice caution announcement and disabled-guarded 56dp manual button. CatalogPanel and PriceLookupPanel now set retry scope only on current authorized identity lookup network failure, reset it on barcode/terminal/scope/next lookup, hide synchronously on any mismatch; Catalog retry explicitly calls `lookup(false)` to prevent unintended quick-scan auto-add. Existing warning testIDs/strings remain. Light/dark tests for both screens with failed request and double retry to successful read-only FOUND; pure guard/scope tests for auth/expiry/mismatches and disabled event. No local Node/Android checks, exact-head GitHub CI required. No money, provider, PSP/fiscal activation.
