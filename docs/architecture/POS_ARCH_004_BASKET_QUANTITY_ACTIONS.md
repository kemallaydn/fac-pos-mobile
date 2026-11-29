# POS-ARCH-004 | Stateless quantity actions in Market Kasa

Refs #201 (existing CatalogBasketLine extraction) and #164 (Market Kasa). Additional source-only composition; no device acceptance closure.

`CatalogBasketLine` remains the identity-only row component, owning description, stockCode, barcode and `QuantityEditor`. `CatalogBasketQuantityActions` is a stateless native presentation component for current count and +, -, Remove actions. It preserves the old `basket-plus-*`, `basket-minus-*`, `basket-remove-*` native testIDs and accessibility labels, 56dp minimum touch areas, explicit delete semantics at quantity 1, disabled increment at quantity 999, and the callback `onQuantity(barcode, nextQuantity)` supplied by the trusted parent. It owns neither a basket store nor merchant/session/terminal, money, stock or persistence.

New direct Jest covers two color schemes, IDs, native roles, touch size, callback values and bounds. Existing CatalogBasketLine integration Jest covers typed QuantityEditor. Both exact-head CI workflows are required; physical Android/TalkBack/200% font, scanner and provider testing NOT RUN.
