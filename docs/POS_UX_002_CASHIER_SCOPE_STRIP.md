# POS-UX-002 | Read-only cashier scope/status header

Issue: [#168](https://github.com/kemallaydn/fac-pos-mobile/issues/168). Incremental legacy parity work for LEG-028 and LEG-132; **these broader issues remain open**.

## Verified source
Frozen `mobile-sales-new@6e58d67e` [`src/screens/Home/HomeHeader.js`](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/HomeHeader.js) shows legacy store and POS identifiers. That is observed UI behavior, **not** trusted terminal identity/permission evidence.

## New safe behavior
- `cashierScopeModel.describeCashierScope` is a pure presentation projection of the currently valid session. Store and merchant labels come exclusively from the authenticated server context after matching selected UUIDs; stale local `selectedStore` strings are not trusted.
- Signed-out, expired, mismatched user and missing/foreign store selection show **no stale personal/store names**.
- `CashierScopeStrip` appears beneath the persistent financial-disabled banner on both handheld and tablet layouts. It shows actor, store, merchant and role *only* for a matching scope, and always displays **Terminal doğrulanmadı · ödeme kapalı**.
- No bank/PSP/TMS/fiscal/terminal API, NativeModule, network call, state mutation, persisted token or charge path is added. The display never claims signed proof of physical terminal possession.
- Unit/JS source and React Test Renderer tests check selected/missing/foreign/expired cases, no token projection, dark/light variants. CI exact-head green is required before merge. On-device layout, accessibility and terminal authority remain open.

## Scope boundary
The old app's raw terminal identifiers must **not** be accepted from an editable local setting as readiness. Only a separately verified, immutable backend/terminal device-binding contract can ultimately change the unverified device label. No such capability is introduced here.
