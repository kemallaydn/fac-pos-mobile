# POS-UX-052 | Fiyat Gör token-expiry native-event fence

Refs [issue #307](https://github.com/kemallaydn/fac-pos-mobile/issues/307), shared terminal orchestration [#177](https://github.com/kemallaydn/fac-pos-mobile/issues/177), LEG-010 [#78](https://github.com/kemallaydn/fac-pos-mobile/issues/78).

## Source risk

- `sessionHasValidScope` is a wall-clock check against the session's JWT expiry, not a React-only identity comparison. A valid terminal selection can outlive token expiry if the session timer has not re-rendered the view yet.
- `PriceLookupPanel.lookup` already checks session expiry on dispatch. `canRefocus` previously used only captured React scope/list and busy state, so a retained native refocus callback could still attempt a local focus after the session expired. The terminal choice and barcode input callback also needed the same time-of-event guard.
- Neither a successfully listed terminal nor a focused barcode TextInput proves real physical device possession, price, stock, money, or fiscal authorization.

## Bounded change

- `PriceLookupPanel.canRefocus`: include `sessionHasValidScope(session)` so the next render disables focus for expired sessions.
- Local focus `onPress`, `chooseTerminal`, and `editBarcode`: recheck `sessionHasValidScope(session)` when invoked, not just when rendered. They remain protected by current origin/list/terminal-selection epochs.
- Keep `lookup` live expiry gate, original legit same-batch initial choice/barcode event, current scanner Enter semantics and all existing native testIDs. No new HTTP calls, SDKs, dependencies or production credential logging.

## Regression

- `__tests__/Leg010PriceLookupRefocus.test.tsx` adds light/dark clock-controlled scenarios: load + choose a server-returned terminal before expiry; retain focus, barcode and radio events; advance the clock **without rerender**; verify focus helper receives authorization=false, old barcode cannot mutate, no product GET; rerender displays locked state. No fake financial operation.
- All existing Test Renderer tests plus exact current PR-head TS/ESLint/Jest/HTTPS and Source Contracts require completed SUCCESS before merge. This file contains design-time claims only, not a PASS result.

## External gate

Real Android phone/tablet, keyboard-wedge and physical barcode scanner timing, TalkBack/200% font, authorized staging/provider, terminal pairing, price/stock/VAT, PSP/fiscal/payment NOT RUN or enabled. Parent #177 / LEG-010 #78 remain OPEN.
