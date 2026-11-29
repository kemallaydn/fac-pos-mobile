# POS-ARCH-004 | Extract basket quantity action controls
State: STARTED, 2026-11-29 UTC
Branch: refactor/pos-arch-004-basket-quantity-actions
Mobile main at START: 3dbca2478bbedbcdb78125f029860fbe4f4bd260
Backend main last observed: 952ca9c99d7b0dae546d489c5cece2ad83a05ad5
Concurrent open PR: mobile #232 at HEAD 79344674043157f880230898c1bddb8ec35d2717, exact-head CI still ongoing; no backend open PR.
Refs #201 architectural follow-up, #164 market Kasa. #201 already has extracted CatalogBasketLine; this is a small further composition, not an attempt to close physical acceptance.

## Scope
Extract +/-/remove and current quantity presentation from CatalogBasketLine into a stateless CatalogBasketQuantityActions component while retaining native testIDs, accessibility labels, touch targets, 999 max gate, callbacks and QuantityEditor independently. All parent-owned basket, auth, clear/undo, pricing and API logic unchanged. New light/dark direct component tests, existing integration test suite stays green.

## Test and merge gate
Only exact-head POS Mobile JavaScript baseline and source-contract workflow completed SUCCESS permit merge; physical Android scanner/TalkBack/200% type, device/provider E2E NOT RUN. Do not touch payment, pricing, VAT, stock or backend. Keep work isolated from #232 QuantityEditor and its tests.

## DURING / CI gate
- Extracted read-only quantity actions row with 56dp actions, labels, testIDs, 999 disabled guard and barcode-bound callbacks into `CatalogBasketQuantityActions.tsx`. `CatalogBasketLine` retains identity and typed `QuantityEditor`, and owns no additional state. New direct light/dark and boundary Jest; existing CatalogBasketLine Jest remains integration contract. PR #232 still independently CI-gated; production quantity logic, backend, tax/payment untouched. No local Node/Android/TalkBack checks; exact-head two GitHub workflows required before merge.


## Reconcile after #232 (2026-11-29)
- Parallel #232 merged successfully at `de1e3f58a25a9b814c34d24d1abe22ea9b329ff1`. Prepared a two-parent merge commit that preserves the exact new main tree (including QuantityEditor accessibility and test repairs) plus POS-ARCH-004 new source/tests/docs. Shared status and plan are append-only in main-first chronological order.
- Any original PR #233 CI run based on `164718c70cfd8a41c86a4897a653f94247ad6cc1` is STALE for merge. New exact merge HEAD requires two completed SUCCESS workflows. Physical scanner/Android/TalkBack/200% font and provider acceptance NOT RUN.
