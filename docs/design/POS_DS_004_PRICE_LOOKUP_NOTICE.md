# POS-DS-004 | Shared unpriced Fiyat Gör caution presentation

Issue [#195](https://github.com/kemallaydn/fac-pos-mobile/issues/195) under Design System Stage 1 and existing [Fiyat Gör epic #174](https://github.com/kemallaydn/fac-pos-mobile/issues/174). This source refactor does not make price lookup a real amount provider.

## Behavior preserved

- Existing `PriceLookupPanel` still enforces current authenticated actor/store/eligible-terminal scope, stale request rejection and no basket/payment operations.
- The prior `price-lookup-amount-unavailable` outer view/testID is retained **unchanged** for legacy source/tests. Its visible content now comes from the already-shared `PosNotice` under distinct `price-lookup-price-unavailable-notice` testID, so both composite and native accessibility nodes do not break old exact-ID queries.
- Exactly the same visible lines remain: **Fiyat: Kullanılamıyor** and **KDV, stok ve güncel fiyat doğrulanmadı. Buradan satış veya tahsilat yapılamaz.**
- Tone is `caution` using semantic light/dark colors and a polite grouped accessibility announcement, not a false authorized amount, zero-price fallback or successful payment state.
- No changes to barcode input/Enter, terminal selection, request timing, error mapping, HTTP DTO, backend, authorization, native scanner/scale/receipt or financial release flags.

## Evidence and next gates

| Required proof | Current source artifact / status |
| --- | --- |
| Guest locked state and caution notice in both themes, exact text/accessibility | `__tests__/PriceLookupUnavailableNotice.test.tsx` |
| Existing store-scoped FOUND/NOT_FOUND, stale response, Enter deduplication | `__tests__/PriceLookupPanel.test.tsx` unchanged |
| Mobile TypeScript/Jest/ESLint and read-only source contracts | GitHub Actions exact-head required, attach run IDs/result before merge |
| Real Android phone/tablet screenshot, TalkBack, 200% text, screen contrast | **NOT RUN** |
| Real PMS/stock/VAT authorization, quote, payment, fiscal receipt | **NOT IMPLEMENTED / NOT ENABLED** |

This is a safe Design System adoption slice. It does **not** close #174, #164 or any legacy payment/price issue. Keep all provider/device and product UX acceptance work open until real evidence exists.
