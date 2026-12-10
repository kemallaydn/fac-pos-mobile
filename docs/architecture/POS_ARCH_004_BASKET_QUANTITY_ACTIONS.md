# POS-ARCH-004 | Stateless quantity actions in Market Kasa

Refs #201 (existing CatalogBasketLine extraction) and #164 (Market Kasa). Additional source-only composition; no device acceptance closure.

`CatalogBasketLine` remains the identity-only row component, owning description, stockCode, barcode and `QuantityEditor`. `CatalogBasketQuantityActions` is a stateless native presentation component for current count and +, -, Remove actions. It preserves the old `basket-plus-*`, `basket-minus-*`, `basket-remove-*` native testIDs and accessibility labels, 56dp minimum touch areas, explicit delete semantics at quantity 1, disabled increment at quantity 999, and the callback `onQuantity(barcode, nextQuantity)` supplied by the trusted parent. It owns neither a basket store nor merchant/session/terminal, money, stock or persistence.

New direct Jest covers two color schemes, IDs, native roles, touch size, callback values and bounds. Existing CatalogBasketLine integration Jest covers typed QuantityEditor. Both exact-head CI workflows are required; physical Android/TalkBack/200% font, scanner and provider testing NOT RUN.

## LEG-024 #88 | Optional touch quantity keypad

The current 1..999 integer-only quantity editor retains its existing typed input and Enter action. An explicit keypad button opens a local scratch count with digits, 00, clear and backspace; apply commits only a valid integer through the existing row callback, cancel restores the previous typed draft. Touch pad and old typed events are mutually exclusive; closing/reopening retires callbacks, changing committed count or authenticated scope retires the editor. Existing parent row identity and scope checks are retained. This is an identity-only basket count, not a money/weight input, stock hold or sale authorization. Six Jest cases added; real Android scanner/TalkBack/layout still requires acceptance.

## LEG-024 #88 | Exclusive quantity input

A rejected typed paste (decimal, signed, oversized, or non-digit) blocks both typed Enter and Apply until valid input replaces it; the last accepted draft is not silently committed. Opening the touch keypad creates independent scratch input; cancellation restores the preceding draft and rejection state. Only the active input mode exposes its apply action, and retired typed callbacks cannot apply keypad scratch input. Three Jest cases (including light/dark) added; exact-head CI and physical Android acceptance still required.
