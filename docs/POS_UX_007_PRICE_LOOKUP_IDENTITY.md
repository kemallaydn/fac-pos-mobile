# POS-UX-007 | Independent, identity-only Fiyat Gör (Price Lookup)

Issue: [#175](https://github.com/kemallaydn/fac-pos-mobile/issues/175). A first safe, testable slice of broader source parity [#174](https://github.com/kemallaydn/fac-pos-mobile/issues/174), which remains OPEN.

## Observed source and intentional differences

Frozen legacy `mobile-sales-new@6e58d67e/src/screens/PriceLookup/index.js` has a dedicated FİYAT GÖR route, barcode scanner callback or manual input, a `getItem` lookup, error/no-result feedback and a product result component. Its price depends on `getItemToPostItem` and `stockPriceNo`/HOPI selection; these are **not trusted** source amounts, currency, VAT or an accepted signed provider contract.

The new screen has its own `price-lookup` navigation route, separate from the identity-only cashier basket. It reuses the existing **read-only** POS backend API contracts `eligibleTerminals` and `lookupCatalog`; it introduces no pricing, settlement or payment endpoint.

## Scope and user experience

- Valid current session and merchant/store chosen **from the authenticated backend context** are required; selected local display labels cannot substitute for trusted names or scope.
- Explicit selection from server-eligible terminal IDs is required before a barcode can be queried. A terminal ID from this list still is **not** proof of physical terminal possession or financial authority.
- Manual `TextInput`, submit/Enter from keyboard-wedge scanner and a search button are supported. No native scanner service is installed in this slice.
- On edit, terminal/store/session change or component unmount, outstanding results are invalidated. Async out-of-order responses cannot disclose stale item identity. An exact match of returned barcode to requested barcode is required; NOT_FOUND, UNKNOWN, mismatch and network problems display nonfinancial messages.
- The pure `decidePriceLookup` projection copies **only barcode, stockCode and description**, dropping any unexpected provider pricing fields. It never auto-adds to basket.
- The price/status panel **always** says `Fiyat: Kullanılamıyor` and `KDV ve stok doğrulanmadı`. A real price is never guessed, and there is no payment or basket action.

## Tests and remaining gates

Node model tests cover the identity whitelist, exact barcode match, invalid codes, missing/mismatched statuses; Jest UI tests cover signed-out and authorized scope, editable barcode, terminal load/selection, FOUND and NOT_FOUND, and stale async responses. Navigation smoke and source contracts remain mandatory on the **exact PR head**.

**Not accepted:** native scanner SDK, 500ms legacy key buffering, camera, offline hardware, actual product price/currency scale, active stock, discount/HOPI, VAT/fiscal receipt, certified payment, device screenshots and staging provider evidence. Full PriceLookup parity stays in #174; LEG-010 hardware scanner stays open.
