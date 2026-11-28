# POS-DS-005 | Safe Kasa empty and restricted state UI

Source issue [#199](https://github.com/kemallaydn/fac-pos-mobile/issues/199) under [market-first UX epic #164](https://github.com/kemallaydn/fac-pos-mobile/issues/164) and [Design System Stage 1](RETAIL_POS_DESIGN_SYSTEM_PLAN.md). This is a source-level **presentation adoption**, not proof of hardware, payment, identity, or provider readiness.

## Delivery

- New `src/design-system/components/PosEmptyState.tsx` accepts an **explicit caller-supplied message**, semantic palette and `variant: 'empty' | 'restricted'`. It owns no session, SKU, price, stock, or financial state. It renders one native `Text` with explicit accessibility label and reusable quiet/restricted surface styles in light/dark.
- `src/features/cashier/CashierOverview.tsx` uses `PosEmptyState` only where recent identity-only lines are empty. The existing `cashier-recent-empty` testID is on the native Text, so existing tests checking `props.children` stay valid.
- Exact prior Turkish messages are unchanged: **Ürün ekledikçe son okutulanlar burada görünür.** when a scoped basket is empty, and **Ürünleri görmek için yetkili mağaza oturumu gerekli.** when there is no authorized scope.
- Existing `scoped ? lines : []` masking, count calculation, recent lines and disabled checkout / unavailable total never move into the presentational component. No fake zero-priced sale, automatic login or server call.
- No API, React Navigation, Android SDK, financial provider, cash drawer, printer or terminal operation added.

## Verification and remaining gates

| Gate | Source evidence |
| --- | --- |
| Empty/restricted text, native testID, theme semantics, accessible labels | New `__tests__/PosEmptyState.test.tsx` |
| Unscoped private product identities hidden; checkout always disabled | New `__tests__/PosEmptyState.test.tsx`; existing `CashierOverview.test.tsx` |
| Phone/tablet market Kasa regression and 56dp status/button behavior | Existing `CashierWorkspace.test.tsx`, `App.test.tsx`, `PosDesignPrimitives.test.tsx` |
| All required JavaScript/TypeScript/ESLint/Jest and source contracts | Exact PR HEAD GitHub Actions runs, results must be checked before merge |
| Screen reader TalkBack, 200% fonts, real phone/tablet visual screenshots, contrast | **NOT RUN**, require physical QA before full UX acceptance |
| PMS price/tax/stock, real payment/fiscal/PSP/terminal | **NOT RUN/NOT ENABLED**, outside this PR |

This PR completes only the bounded source presentation slice. Keep the 145-LEG acceptance register and UX epic #164 open until their separate provider/device proof exists.
