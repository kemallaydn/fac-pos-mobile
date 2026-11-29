# POS-MOB | Barcode scope-transition input hygiene

State: STARTED, 2026-11-29. Branch: fix/pos-mob-scanner-scope-reset. Mobile main 1ed144c0ec4758f6724fdd036ba90dbb1ff86a72. Backend main 952ca9c99d7b0dae546d489c5cece2ad83a05ad5. Open PR: 0 mobile / 0 backend at start.

Refs: mobile #157 and #78 scanner/Enter acceptance, #164 Kasa UX. Source-only partial; hardware and legacy acceptance remain OPEN.

Source observation: CatalogPanel scope invalidation useEffect resets server terminal selection and found product, but retains barcode input, basket search and sorting. When credentials or verified merchant/store change, those uncontrolled-by-backend strings can persist to a new user; old barcode may be accidentally reused after fresh terminal selection. Keep refocus and authorized keyboard-wedge scan behavior intact.

Scope: reset barcode input and basket search/sort only on existing baseUrl/session/selectedStore invalidation, without clearing parent-owned basket, changing HTTP/provider behavior, or enabling financial operations. Add regressions for scope reset and secure fresh auth. Do not reset barcode on normal line updates.

Source tests CI required exact PR HEAD: JS baseline and source contracts; local Android/TalkBack/keyboard wedge NOT RUN. No price/stock/VAT/payment/fiscal/native SDK/backend changes.

NEXT: implement + test + doc, open PR, verify both workflows SUCCESS before squash merge.

## DURING
- CatalogPanel existing auth/store/baseURL invalidation also clears transient barcode and basket filter/sort; no parent basket clear, no API or financial change. Added Leg134ScannerRefocus light/dark logout/login regression, disabled lookup/refocus until new trusted terminal. Physical hardware and local Node NOT RUN. Exact-head both workflows required.
