# POS-UX-011 | Kasa sepet satırları erişilebilirlik

Refs: Mobile #164 and #160; both remain open pending real device acceptance.

Current source issue: minus with quantity=1 passes onQuantity(barcode,0), actually removing local identity, while old accessible label said decrease. The remove button had no product-specific label. Plus at 999 was disabled without explicit accessibility state. Recent product name is visually truncated and previously lacked a complete TalkBack summary.

Source-only change: precise item labels, amount-one removal warning, 999 disabled semantics, complete scoped recent-product name/quantity/barcode + unverified-price announcement. Existing callbacks, testIDs, 56dp controls, phone/tablet layouts, scope privacy and closed money features are preserved.

Tests: `CatalogBasketLine.test.tsx` and `CashierOverview.test.tsx`. Exact current HEAD TypeScript, ESLint, Jest and source contracts CI required. Physical TalkBack/200% font, Android scanner, tablet/phone screenshots, device, provider staging and security NOT RUN. No fiscal/payment/sale authorization implied.
