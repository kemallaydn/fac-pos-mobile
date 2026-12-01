# POS-UX-008 | Market-first responsive cashier workspace

Source issue: [#191](https://github.com/kemallaydn/fac-pos-mobile/issues/191), under [Kasa UX epic #164](https://github.com/kemallaydn/fac-pos-mobile/issues/164). Reference: [Modern Cashier brief](MODERN_CASHIER_BRIEF.md), [retail design plan](RETAIL_POS_DESIGN_SYSTEM_PLAN.md).

**Status:** implemented source composition only; no physical tablet/handheld screenshot, Figma design approval, touch-performance study, or real provider/device acceptance.

## Existing source preserved

- Same `CatalogPanel` instance: authenticated store + eligible terminal lookup, barcode keyboard-wedge input, identity-only basket and historical draft controls. Basket state/history, add/quantity/clear/restore callbacks and session reset remain owned by `PosAppShell`, not duplicated in the visual workspace.
- Same `CashierOverview` with `cashier-line-count`, `cashier-quantity-count`, `cashier-amount-unavailable` and `cashier-payment-disabled` testIDs. A priced quote, stock, VAT and trusted payment terminal are absent, so **Ödenecek tutar: Kullanılamıyor** and disabled checkout remain absolute.
- Scope masking: without an authorized selected store, summary receives `scoped=false` and must never display stale product identities, even if a previous basket is still in memory.

## Actual responsive layout modes

| Full device width / context | Mode | Columns, reading order |
| --- | --- | --- |
| ~360–767dp handheld | `handheld` | one: barcode and catalog/basket first, identity-only summary below |
| 768–1099dp tablet (236dp navigation rail reserved) | `stacked-tablet` | one: catalog before summary so touch targets do not crush |
| 1100–1279dp tablet | `split-tablet` | two: catalog/basket grows + 260dp summary |
| 1280dp+ landscape tablet | `wide-tablet` | three: honest quick tools ~22%, existing catalog/basket ~48%, unavailable totals and disabled action ~30% |

At 1280dp total width, the existing 236dp navigation rail and 48dp content padding leave roughly 996dp for Kasa; the global `maxContentWidth` token caps content at 980dp. The three-column ratios are presentation targets to validate against real type sizes. Horizontal phone rotation, split-screen, tablet keyboard, 200%-scaled system font and actual 768dp hardware must be checked on device.

**No fake catalog categories:** wide tablet rail displays only an existing, read-only **Fiyat Gör** navigation shortcut and an explicit **Kategoriler ve favoriler henüz bağlı değil** message. This button merely routes into the existing scope-gated identity-only PriceLookupPanel; it does NOT enable real price display.

## Dependency and state diagram

~~~text
PosAppShell
  session/store context + basketHistoryReducer + route
          |
          v
CashierWorkspace (presentation only, viewport/layout mode)
  [wide only] Fiyat Gör shortcut -> setRoute('price-lookup')
  center: exact existing CatalogPanel + guarded undo
           | onAdd, onBatchAdd, onQuantity, onClear, onReplace
           v same single basket history in PosAppShell
  right/below: CashierOverview(scoped, identity-only lines)
              unavailable amount and disabled payment action
~~~

No new Java backend, API, native library, state store, device bridge or payment lifecycle is added. Phone and tablet share **one** source of transaction/business state.

## Test and QA evidence matrix

| Item | Evidence level |
| --- | --- |
| Breakpoint boundaries, scanner/basket-before-summary order, wide-only quick tools | `__tests__/CashierWorkspace.test.tsx`, source-level Jest |
| One catalog slot, scoped stale basket masking, checkout disabled in all widths | `__tests__/CashierWorkspace.test.tsx`, existing `CashierOverview.test.tsx` |
| Current App route, basket undo, login/logout and guest locks | Existing `__tests__/App.test.tsx`, `__tests__/PosBasketUndoShell.test.tsx` |
| TypeScript, lint, Jest and source contract suites | GitHub Actions **exact PR head**, cite actual run IDs and result in PR before merge |
| Phone 360/480, tablet 768/1100/1280 screenshots, physical 200% font, TalkBack | **NOT RUN**, no source-level CI substitution |
| Sticky handheld summary, actual verified categories, true multi-row performant scroll | **NOT DELIVERED**, separate development/QA issues |
| PMS/stock/tax canonical priced quote, payment/fiscal/PSP/printing | **NOT AVAILABLE**, no transaction authority or live-device acceptance |

## Next safe design steps

1. Review live device screenshots and scanner focus/no-focus/error/HOLD states with the target 360dp and 1280dp hardware. Rebalance widths and density from evidence, not placeholder imagery.
2. Provide focus-managed handheld sticky summary only once it can be kept permanently **unpriced/disabled**, without blocking keyboard scanner or duplicating summary state.
3. Extract inside `CatalogPanel` into independent scanner and basket presentation where source tests prove its existing scope, pending request and undo behavior. Never simultaneously rewrite session/terminal authorization.
4. Add category/favorites with approved provider catalog semantics, then server-authoritative quote only after explicit external evidence. Full epic #164 and any LEG acceptance remain open.

No Figma approval or device test is asserted by this PR.
## POS-UX-008 | Accessibility font-scale-aware tablet reflow (2026-12-01)

- The earlier source-only breakpoints used **full device width** only. Even at 200% Android text scaling, a 1280dp tablet was shown in wide 3-column mode, despite 236dp navigation, 48dp padding and 980dp capped content. This was a source-inspected layout risk, not a documented physical defect.
- `PosAppShell` now supplies its existing `useWindowDimensions().fontScale` to `CashierWorkspace`. The pure layout mode uses width after sidebar/padding and the content cap, divided by at least the current font scale. At 1.0x, existing 768/1100/1280dp boundaries stay unchanged. For 1.2x at 1440dp it uses two columns; for 1.25x or 2.0x at common tablet widths it uses stacked single column. Invalid scale/width fail closed to single-column handheld presentation.
- This only changes visual composition: one existing CatalogPanel is reused, identity-only basket and undo remain unchanged, empty/unknown monetary amounts and disabled payment remain. The wide-only Fiyat Gör shortcut is hidden while the layout collapses, but its existing normal navigation route is unaffected.
- Added source-only `CashierWorkspace` Jest breakpoint matrix, invalid scale checks and light/dark 1x->2x->1x rerender demonstrating no duplicated catalog, lost identity lines or enabled payment. AppShell forwarding is verified by TS and full CI; physical font scaling remains unproven.
- **External gates:** real Android phone/tablet screenshots at 360, 768, 1100 and 1280dp, 200% system font, TalkBack focus and 56dp touch measurements, real keyboard-wedge scanner timing and provider/staging acceptance NOT RUN. Issue #191 remains OPEN until evidence; no device/financial authority granted.
