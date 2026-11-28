# POS-UX-003 | Recent products in identity-only cashier overview

Tracking issue: [#170](https://github.com/kemallaydn/fac-pos-mobile/issues/170).

**Legacy observation:** The pinned read-only `mobile-sales-new@6e58d67e` uses an item list on `src/screens/SalesMain/BasketItems.js`. It also deduplicates the Home product list by barcode, but does not prove a provider pricing policy. This PR implements a **proposed modern presentation**, not a claim of exact screen parity.

## UI behavior

- The existing tablet/phone `CashierOverview` now shows up to the **four most recently appended identity-only** catalog draft rows, reverse display order (most recent first), including their description, count and exact barcode. A small additional-line count is displayed when more than four exist. It does not reorder or mutate the canonical basket.
- The projection `recentCashierLines` is small, pure and immutable. It never includes `stockCode`, tax, currency, price, inventory reservation or payment evidence.
- No matching current authenticated merchant/store context means **no line identities shown** in the overview, even if stale basket state exists. Empty and signed-out states are explicit.
- Amount remains `Kullanılamıyor` and payment is a disabled button without callback. No new network, native SDK or fiscal path.

## Tests and gates

Node's pure projection tests cover last-four ordering, exact leading zeros/case, immutability, malformed identities and missing scope. Jest covers phone and tablet read-only summaries, empty/signed-out behavior, disabled payment and store-scope guard. Exact-head TypeScript/ESLint/Jest and source-contract GitHub CI required; hardware screenshots/real-scanner acceptance remain separate.

This advances LEG-019/029/030/130/131 incrementally. None of those legacy parity/physical-device issues is closed here.
