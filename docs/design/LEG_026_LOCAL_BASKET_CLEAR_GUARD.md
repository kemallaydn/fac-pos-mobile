# LEG-026 | Explicit local identity basket clear and terminal-switch protection

**Issue:** [LEG-026 #90](https://github.com/kemallaydn/fac-pos-mobile/issues/90). **Matrix P is source-only local identity UX, not an authorized financial document cancellation**. Keep issue OPEN for backend role, PSP/TMS/fiscal and device/staging acceptance.

## Frozen read-only legacy evidence (OBSERVED)

Pinned `mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/CancelButton.js`:
- Checks `cart.totalItems.length` (rejects empty), `ifAnyPaymentDone()` (if true instructs payment cancellation first), `checkPermission(PERMISSION_CANCEL_DOCUMENT, cancelDocumentWithUserRight)` and a beep + `Alert.alert` yes/no.
- After yes it can send `sendTransactionLog(1, getReceiptCode(...))`, increment `transactionsNum`, clear `total`, cart and logs, send an unverified `openSocketConnection('CL ***SCREEN CLEAR***')`, and `releaseRefund` if refund route. None of these historical provider/vendor operations is approved, idempotent or suitable for blind migration.
- This legacy flow represents **financial cancellation and potential already-sent payment**. The new UI source change below explicitly does NOT implement it.

## Current modern POS behavior and gap

- `CatalogPanel` deals only with **unpriced, volatile catalog identity lines** (barcode, stockCode, description, quantity). It already implements **two-step manual** `basket-clear`: first press labels confirmation, second only if a `JSON.stringify(scopedLines)` fingerprint still matches calls `onClear`; `basket-clear-cancel` aborts. Edits, restores and scope changes revoke the confirmation. There is no payment/quote/fiscal operation.
- `PosAppShell` owns the volatile identity reducer. Explicit user clear drops undo, and origin/session/merchant/store security changes immediately clear the basket to prevent cross-tenant leakage. These forced local security resets **must not be deferred for a confirmation**.
- **Detected implicit data-loss path**: `CatalogPanel.loadTerminals` called `onClear` on simple terminal-list refresh; `chooseTerminal` called `onClear` on terminal change. Both could discard a nonempty local identity list without the existing two-step clear UX, although loading terminals is a read-only request and choosing a server-eligible terminal is not a financial action.

## Source-only improvement

- Before optional **terminal-list GET** or terminal change, check `linesRef.current.length > 0`. With a nonempty basket, return early with a clear warning: save to a separately authorized draft or explicitly complete the existing two-step local `Listeyi temizle` flow. No request, selected-terminal change, basket mutation, payment event, refund, fiscal action or status read happens.
- With empty basket, the existing authenticated merchant/store scope and server-returned eligible terminal checks are unchanged; refreshing and selecting proceed as before.
- Do NOT retain unpriced basket across a new tenant/session/origin or reattach it to another terminal. Forced security revocation and logout reset still occurs immediately. No silent data recovery, durable financial journal mutation or provider retry.
- Two-step manual clear remains existing code. This source milestone only fixes **implicit destructive shortcuts**, not complete legacy sale cancel/reversal.

## Tests and acceptance boundaries

- `__tests__/Leg026GuardedTerminalBasketClear.test.tsx`: in light and dark, a nonempty basket blocks terminal reload before any HTTP/onClear, existing clear cancel is no-op, explicit double confirm calls onClear once, after external reducer empties lines load and first terminal selection are allowed, newly nonempty basket prevents switching to another terminal until explicitly cleared. Invalid/expired/foreign session cannot use terminal controls or view locally retained identities.
- Existing `CatalogTerminalPicker.test.tsx`, `CatalogVerifiedStoreScope.test.tsx`, `CatalogBasketSort.test.tsx`, `PosBasketUndoShell.test.tsx` preserve empty-basket/scope/security and undo rules.
- Merge gate: exact current mobile PR HEAD **POS Mobile JavaScript baseline verification** (TS/ESLint/Jest/HTTPS source) and **POS Mobile source contracts** both completed SUCCESS, plus no merge conflicts.
- NOT RUN: real Android scanner, 360/480/768/1280dp, 200% TalkBack focus/keyboard, unauthorized legacy `PERMISSION_CANCEL_DOCUMENT` staging enforcement, partial captured payment, bank void/refund, TMS/fiscal cancellation, daily journal, physical terminal and security acceptance. No active payment/fiscal code changed. Keep issue #90 OPEN.

## 2026-12-10 | Retire initial clear events

The clear action now carries a generation tied to the rendered basket array and increments when opening, confirming or canceling. A late first-press event cannot reopen a canceled dialog or replace a newer confirmation, including basket A-B-A. The fingerprint, existing scope checks, intent identity and two-step local clear remain. Two new light/dark Jest regressions; exact-head CI and device acceptance remain required. No financial cancel authority.
