# POS-UX-011 | Cashier basket accessibility

State: STARTED 2026-11-29
Repo: kemallaydn/fac-pos-mobile
Branch: feat/pos-ux-011-cashier-row-accessibility
Baseline main: 75b2cca41af3c4944783e48729019255d8944713
Backend main: 952ca9c99d7b0dae546d489c5cece2ad83a05ad5
Related issues: #164, #160 (remain open). Resumed from merged #226.

Goal: accessible explicit remove, quantity=1 decrement, disabled 999 state, authorized recent-item a11y summary. Preserve identity-only barcode basket, no money or payment. Source tests and docs. Local Node/Android and hardware tests NOT RUN. Require exact-head JS and source contracts CI before merge.


## DURING / PAUSED_CI (2026-11-29)
- `CatalogBasketLine` ürün bazlı erişilebilir eylemler; `CashierOverview` yetkili son ürün tam ekran okuyucu özeti; iki Jest dosyasında ışık/koyu, silme ve devre dışı/kapalı ödeme regresyonları. Status, plan ve kaynak notu eklendi. Lokal Node/Android ve fiziksel cihaz NOT RUN. CI exact PR HEAD ile iki workflow SUCCESS olmadan merge yok. #164/#160 OPEN.
