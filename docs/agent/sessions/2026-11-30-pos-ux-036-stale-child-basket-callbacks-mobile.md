# POS-UX-036 | Stale nested basket callback fences

2026-11-30T11:19:01.194Z Issue #269. Mobile baseline main b26d6ab368e19f611aafeb570afbd318979e045e, backend main 952ca9c99d7b0dae546d489c5cece2ad83a05ad5. Branch fix/pos-ux-036-stale-child-basket-callbacks.

Source 3079a0ad25cfa00000d1307a9a933505d6041f2a: existing CatalogPanel currentScope ref now tracks terminalId too, parent wraps IdentityDraftPanel onReplace, BulkBarcodePanel onBatchAdd and OwnDraftHistoryPanel onRestore/onDeleted. Guards latest render authenticated scope, configured backend origin, verified merchant/store and selected terminal before calling host basket replacement, bulk add or updating saved history UI. Current-scope native flows unchanged.

Tests e374de2b0b3bb743e64bbb550c2c78649cba1139: mocked child props in light/dark theme; captured old callbacks from first operator/origin, update session & origin, old callbacks no-op before and after new terminal selection, fresh child callbacks allow intended basket writes. PROJECT_STATUS updated b7dfea09788369811f0d2dfaacc1c17d917e17f9.

No local TS/Jest/ESLint or physical device acceptance. Required exact PR HEAD source-and-types (TypeScript/ESLint/Jest/HTTPS) and contracts completed SUCCESS, mergeable clean, squash merge with expected SHA; post-main CI verified separately. Android/scanner/TalkBack/200% font/staging/provider NOT RUN. Backend/payments/PSP/native SDK untouched.
