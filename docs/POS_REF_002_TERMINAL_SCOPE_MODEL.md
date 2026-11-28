# POS-REF-002 | Shared pure store/terminal authorization model

Atomic tracking: [#178](https://github.com/kemallaydn/fac-pos-mobile/issues/178). Partial progress only on the broader common asynchronous terminal flow [#177](https://github.com/kemallaydn/fac-pos-mobile/issues/177), which remains OPEN.

## Existing verified code behavior

`CatalogPanel` (Kasa) and `PriceLookupPanel` (Fiyat Gör) independently checked the current `sessionHasValidScope` and `selectAuthorizedStore` against the server-returned merchant/store context. Both required selected terminal ID+code to exist in the read-only server-eligible list. These checks must remain **identical**; neither the local merchant/store label nor a typed terminal UUID grants authorization.

## Refactor

The new `features/terminal/terminalScopeModel.ts` provides two pure, non-React, dependency-free functions:

1. `resolveVerifiedTerminalStore(session,selected,now)`: only accepts a valid, unexpired matching-user session and a merchant/store pair present in that server-authenticated context; returns **trusted server labels** or null.
2. `terminalIsEligible(terminal,list)`: only accepts an exact ID+code pair in the current provided eligible list; rejects null, wrong code/ID or empty list.

Both Kasa and Fiyat Gör now reuse the same functions. A set of Node source tests covers verified labels vs local forgery, signed-out/expired/foreign scope and exact terminal eligibility. The existing Jest UI and source-contract tests must pass on the exact PR head.

## Deliberately not done

Loading, abort/cancellation, duplicate async terminal-fetch protection and React state lifecycle are **still local to each screen**. The broader [#177](https://github.com/kemallaydn/fac-pos-mobile/issues/177) will consolidate that independently after exact device and API error tests. No server/provider SDK, payment, fiscal, real terminal binding, price/tax/stock or release flags are touched.
