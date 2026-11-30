# POS-UX-031 | Block old barcode query callbacks before HTTP

START 2026-11-30T10:39:14.834Z. Repo kemallaydn/fac-pos-mobile; mobile baseline c9ea08ad2b83c4d20b8e0736abb0c7f1455a15df; backend main 952ca9c99d7b0dae546d489c5cece2ad83a05ad5. Issue #259, branch fix/pos-ux-031-stale-barcode-query.

Concurrent #258 still in CI and modifies CatalogPanel; preserve both changes when rebasing if #258 merges first.

Source observation: lookup initial guard checks captured session, not currentScope until after HTTP. Prevent stale native input's obsolete bearer GET before network. Keep existing authorization and reply guard, identity-only read and no payment.

Local Node/Jest/TypeScript/ESLint NOT RUN. Require exact-head JS and Source Contracts SUCCESS; Android/scanner/TalkBack/200% font/staging/provider NOT RUN.
## DURING 2026-11-30T10:39:45.108Z
- `c308bc0557be4a27c8ecc745473e8024c8e2f6c9`: old captured auth/store/origin blocked at lookup entry before creating HTTP client.
- `5536527b523338c5080004cbe9579c34d0ecb728`: new light/dark Jest stale native barcode submit and search, fresh authorized scoped lookup.
- `e7f8f5c3acecbc4a1c577cb9423b16d621597a02`: PROJECT_STATUS updated. CI and device NOT RUN; both exact head checks required. Parallel #258 still active and modifies same CatalogPanel/test files, so reconcile both changes if it merges first.
