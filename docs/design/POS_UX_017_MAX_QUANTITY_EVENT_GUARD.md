# POS-UX-017 | Disabled increment event defense

Refs mobile #201 (quantity architecture) and #164 (market Kasa), source-only partial improvement.

Native `Pressable` already advertises `disabled={true}` and `accessibilityState={{disabled:true}}` at quantity=999, preventing normal user interaction. A previously bound or direct `onPress` callback could still call the parent with quantity 1000, which trusted `changeCatalogQuantity` must reject. As a defense-in-depth, the handler also checks the current row quantity before dispatching a plus action. Valid count 998 advances to 999, 999 does not emit anything, while decrement and Remove remain unchanged. 56dp touch controls, labels and testIDs unchanged.

Tests simulate a stale or direct handler in React TestRenderer in both light and dark themes; existing full Basket tests and exact-head JS/source CI required. Source tests do NOT prove actual Android scanner/TalkBack/font/IME/device or provider readiness. No real payment, price, stock, tax or terminal SDK is enabled.
