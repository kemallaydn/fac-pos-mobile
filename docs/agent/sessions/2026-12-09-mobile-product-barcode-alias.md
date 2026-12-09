# POS-ARCH-003 Mobile | Add extra barcode to an existing product

State: STARTED
As-of: 2026-12-09 UTC
Agent: ChatGPT via connected GitHub editor, no local checkout.
Repository: kemallaydn/fac-pos-mobile
Branch: feat/pos-arch-003-mobile-barcode-alias-20261209
Base main SHA: 0eb60d228c6375871cee1cb87df41c00bd1eca17
Backend main at START: 70c05594062cb9fbd0514b856283e95be4ae89c5
Backend companion: [PR #262](https://github.com/kemallaydn/fac-pos-backend/pull/262), **OPEN, exact-head Java25/PostgreSQL CI IN PROGRESS** at START.
Both mobile main CI runs: #48312455113 JS and #48312455114 Source Contracts SUCCESS; backend main #48314677877 SUCCESS.
Mobile open PRs at START: 0. Backend #262 must merge and be verified before considering this companion ready for any deployment.
Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/327
Related backend #178; official price/tax/stock authority blocker backend #207.

## Goal
- Existing mobile `InternalProductMutationPanel` can rename/disable after a fresh authenticated admin detail version read. It offers no way to add a second barcode even though backend now has a new guarded POST endpoint in #262.
- Implement strict `PosApiClient.addInternalProductBarcode` against that exact versioned contract with no retries and response validation; add manual "Ek barkod" input/button on OWNER/MANAGER product edit panel, gated on current active product and version, all stale session/AppState/writer guards reused.
- After success close the edit panel and invalidate the old admin list via onApplied('barcode'), requiring manual refresh. The old barcode, SKU and price/stock remain unchanged. Timeout/409/invalid response locks writes until an explicit fresh server read; never auto-submit.
- Light/dark RN Jest and strict HTTP client tests, stale callback and scope, duplicate callback, invalid input, valid response and denial. Preserve existing rename/disable regressions.

## Safety and exclusions
No hardware scanner SDK, barcode price source, inventory, VAT, payment, fiscal, receipt or real operator release. Internal-master flag stays default/production OFF. No Expo. Real Android/staging/production tests NOT RUN. Do not revive external ERP/HYBRID direction.
Local Node/Jest/TypeScript NOT RUN through GitHub editor. Require exact PR-head JS (TS/ESLint/Jest/HTTPS) and Source Contracts SUCCESS before SHA-locked squash merge, plus backend #262 merged/source contract availability.

NEXT: 1) source+tests; 2) PR+CI; 3) merge only after backend contract + current mobile workflows successful, otherwise PAUSED_CI.
