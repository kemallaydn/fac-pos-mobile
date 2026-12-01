# POS-UX-055 | Basket native callback scope in AppShell

## Risk

- The volatile, unpriced Kasa identity basket lives in `PosAppShell`'s single `basketHistoryReducer`. `CatalogPanel` already fences its own async read/native handlers, but AppShell previously passed bare `dispatchBasket` callbacks to the child and the native `basket-undo-last` button.
- A callback retained from a previous authenticated operator, a different selected store or a previous Kasa route could therefore dispatch an `add`, `batch-add`, `quantity`, `clear`, `restore` or `undo` into a later basket in the *same mounted shell*. Resetting basket on logout/switch does not guard against a stale event **after** that reset.
- This is a source-observed race/boundary issue, not a reported hardware failure or proof of any actual sale/payment issue.

## Bounded fix

- AppShell binds every basket mutation callback to a unique render-time scope identity containing the session pointer, **token value**, verified merchant/store selection IDs, origin and active route. Each attempted dispatch checks latest scope identity, current `sessionRef`, live JWT expiration, authenticated cashier scope, **live role-to-route visibility** and captured token/store/origin.
- Real logout, login, store switch, origin change, expiry callback and navigation away synchronously revoke old scope callbacks *before React rerenders*. A reselected identical store does not reset legitimate history. A new render with changed role/token/store/route also installs a fresh event scope.
- The `basket-undo-last` button additionally checks that the callback's `previous` history is the **currently rendered undo target** and was enabled in its own render. A retained disabled/earlier enabled button cannot undo a newer edit.
- Business data remains only unpriced identity lines. No monetary arithmetic, terminal device trust, sale state, native SDK or HTTP endpoint is introduced. Existing `reset`/`clear` reducer rules and valid scanner/basket flows are unchanged.

## Source checks

- `__tests__/PosBasketUndoShell.test.tsx` reuses the real shell and mock session/catalog to save native callback references across logout + another login with same user/token, route exit/return, alternate authorized store, an older disabled/enabled undo target and JWT expiration before timer repaint.
- The tests assert stale handler calls cannot touch the newer basket while current cashier's normal add/undo still works. All preexisting Jest + TypeScript/ESLint/HTTPS and Source Contracts must complete SUCCESS on exact PR HEAD before merging.
- No physical Android phone/tablet, scanner/keyboard-wedge, 200%-font/TalkBack, provider staging or financial certification is claimed. Legacy LEG-026 #90 remains OPEN for any broader authorized-cancel semantics.

## Safety status

- Source-only scoped improvement; no backend, payment/PSP, real price/stock/VAT, fiscal, device ownership, persistence or release flag change.
- A GREEN CI result is not physical hardware or device/provider acceptance. Never close the broader LEG issue solely from source tests.
