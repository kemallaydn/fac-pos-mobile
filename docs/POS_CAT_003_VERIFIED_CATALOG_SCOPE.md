# POS-CAT-003 | Authorized catalog scope, not editable local store labels

Issue [#172](https://github.com/kemallaydn/fac-pos-mobile/issues/172).

## Source comparison

Pinned legacy `mobile-sales-new@6e58d67e` `src/screens/PriceLookup/index.js` uses a barcode scanner/manual input with an external `getItem` lookup and temporary search focus. It does not supply tenant/terminal authorization evidence. The existing FAC POS Mobile implementation already has keyboard-wedge Enter and quick-scan dedup, server-selected terminal and constrained identity-only basket.

## Safe change

- Reuse existing pure `sessionHasValidScope` and `selectAuthorizedStore` to resolve the current selected merchant/store strictly through the **server-returned authenticated context** on each render.
- `CatalogPanel` displays **trusted server merchant/store names**, not the mutable `PosStoreSelection.merchantName/storeName` labels; local IDs are never treated as proof without a context match.
- Wrong/foreign merchant or store, logout or expired session locks the terminal selection and barcode lookup, prevents terminal/lookup calls and scanner focus, and conceals stale in-memory product identities and counts. The host still owns clearing volatile basket state.
- Server-listed terminal selection, 64-character barcode validation, quick-scan Enter, duplicate-request guard and source API remain unchanged for valid sessions.
- Jest tests assert valid IDs + forged labels, foreign merchant/store, expired/signed-out cases, no stale catalog item visibility and no HTTP call. Existing TerminalPicker quick-scan tests remain mandatory.

## Boundaries

This does not assert physical scanner or POS terminal certification, price or stock authority, fiscal receipt, PSP approval, payment activation, or staging E2E. Existing LEG-010 hardware and LEG-011 real PMS contract issues remain open. Exact-head TypeScript, ESLint, Jest, HTTPS and source contract CI required.

## Regression fixture correction after first Jest run

Initial exact-head Jest revealed two existing UI tests (`CatalogBasketSort`, `BasketSafety`) mounted a nonempty catalog basket with `session=null` and `selectedStore=null` as a convenience. That conflicts with the new fail-closed rule: the screen must not expose identity rows after a signed-out, expired or foreign scope. Their fixtures were updated to valid server-context cashier/store identities **without changing the sorting, deletion confirmation, quantity or server-draft assertions**. New dedicated `CatalogVerifiedStoreScope` tests explicitly assert that signed-out/expired/foreign scopes hide rows/counts and cannot call the backend. Do not suppress scope guard to make old fixtures green.
