# POS-ARCH-003 #327 | Verify filtered history response contract

## STARTED | 2026-12-14 UTC

Connected GitHub editor; no local checkout. Mobile #437 exact-head JS 2094/2094 and Source Contracts SUCCESS merged d2b03c66c1c9862ebb5bb459b08ae1ef1fdcdd18. Backend main 6104031c9290db5bb540273cf1da25a589747f64 post-merge Verify SUCCESS. Backend #304 first CI 49286630777 failed testCompile (Spring 7 header assertion); repaired head cd4faa1b182f9c9e3ac39b84d96af273590611f3 Verify 49289519145 in progress. Resume previous session and additive backend header contract: successful filtered GET only, X-POS-Stock-History-Filter: exact-product-unit-v1 (including empty results). Require exact header on every filtered 200 before body decoding, including later pages and manual refresh; absent, unreadable, wrong or combined marker is INVALID_RESPONSE, never a retry or fallback. Keep unfiltered history compatible and existing HTTP failure semantics. No new response fields, stock/financial/production authority. Backend #304 must merge with exact-head full CI before mobile merge; matched deployment required for filtered reads. Local full JS/device/staging NOT RUN. Expected changes: HTTP client, tests, API contract, status and session.

## PAUSED_CI

Client 8b446287df5acb0fa3fb75af2c8d32669f3cfe79, eleven additional Jest cases 8ca52122977fe4080a2a945c2317930eac5b6ff8, API/status updated. Explicit required success header is checked before JSON; unchanged HTTP error precedence and unfiltered compatibility. Full local JS/device/staging NOT RUN. Require exact-head JS + Source Contracts, backend #304 successful merge and current base before squash. No operational authority or deployment.

## REPAIR | 2026-12-14 UTC

Backend #304 exact-head Verify 49289519145 SUCCESS, 991 tests, zero failures/errors/skips, squash merged b0862e360d986d722bc74bdfd706963a1c5f46e4. Mobile initial JS 49289760681 failed TypeScript TS7023 in test header callbacks; Jest and ESLint skipped. Source Contracts 49289760801 SUCCESS. Explicit nullable string return annotations on all parameterized header mocks in 12fcf8c625fb47f08a5118b9ae8ce4b269bd648b; no production logic change. Require both mobile checks SUCCESS on repaired exact head, current base and merged backend before squash. Local full JS/device/staging NOT RUN.
