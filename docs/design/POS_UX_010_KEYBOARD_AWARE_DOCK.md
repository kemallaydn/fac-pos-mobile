# POS-UX-010 | Handheld Kasa keyboard-aware dock

Source issue [#209](https://github.com/kemallaydn/fac-pos-mobile/issues/209), parent [market Kasa epic #164](https://github.com/kemallaydn/fac-pos-mobile/issues/164), partial [LEG-131 #154](https://github.com/kemallaydn/fac-pos-mobile/issues/154) and scanner focus [LEG-134 #157](https://github.com/kemallaydn/fac-pos-mobile/issues/157). Follows [POS-UX-009 pinned unpriced dock](POS_UX_009_HANDHELD_STICKY_DOCK.md). This document is **source-only**, not proof of a tested physical Android IME, terminal or scanner.

## Observed frozen legacy context

Read-only `mobile-sales-new@6e58d67e/src/screens/Home/Small/index.js` uses a `ScrollView` and product/menu settings but does **not** establish a verified keyboard-aware pinned payment area. The new behavior below is a bounded UX safety improvement, not a claim that the old app did it.

## Implementation

- `src/features/cashier/CashierKeyboardAwareDock.tsx` listens for React Native `Keyboard` `keyboardDidShow` and `keyboardDidHide` while mounted, removes both listeners on unmount. The component is a small presentation wrapper: show => render `null` to release vertical space; hide => render the unchanged `CashierHandheldDock` with the caller's single basket and scope. No API, price, provider, device state or persisted event queue.
- `PosAppShell` mounts this wrapper **only** when `route='operations' && !tablet`. It remains outside `ScrollView` and above phone navigation. Leaving Kasa unmounts it and removes subscriptions. A software-keyboard event never changes session authorization, `CatalogPanel` scanner focus, identity-only basket, `CashierOverview` recent-only undo feedback, or a financial flag.
- The existing dock still shows only scoped line/quantity and **Ödenecek tutar: Kullanılamıyor**, with disabled payment/no onPress and no fake zero price. A hardware keyboard wedge may never emit software-keyboard events; in that case the dock stays and scanner focus behavior is unchanged.
- Tablet uses original three/two/stacked `CashierOverview` layouts. No platform-specific native Android keyboard config or new dependency is added.

## Source tests and remaining acceptance

| Proof/gate | Evidence |
| --- | --- |
| Native keyboard show hides dock; hide restores same scope/basket count | New `__tests__/CashierKeyboardAwareDock.test.tsx` |
| Subscriptions registered exactly once and removed on route component unmount | New `__tests__/CashierKeyboardAwareDock.test.tsx`; `App.test.tsx` route checks |
| Signed-out/invalid merchant store prevents old identities and quantities in returned dock | New `__tests__/CashierKeyboardAwareDock.test.tsx`; old `CashierHandheldDock.test.tsx` |
| No duplicate money or payment, disabled checkout before/during/after keyboard | New wrapper test plus existing `App.test.tsx`, `PosBasketUndoShell.test.tsx` |
| All existing typed JS, Jest, ESLint and source contracts | **Exact PR-head** GitHub Actions SUCCESS before merge |
| Physical 360/480dp Android keyboard/IME resize, focus on barcode, TalkBack, 200% font, rotation and external wedge scanner | **NOT RUN**, separate operator/device acceptance |
| PMS price/stock/VAT, quote issuance, certified terminal and PSP/TMS/fiscal receipt | **NOT ENABLED / NOT RUN** |

### Known limitation

The events above are only as reliable as the Android OS, `windowSoftInputMode`, hardware keyboard and React Native native bridge. On some supported devices keyboard events may be absent or delivered after layout changes. On-device screenshots and scanner/IME regression are required; failing devices need a separate native, keyboard-inset-aware path. This source change intentionally avoids inventing real device acceptance.

The PR can complete an incremental presentation source milestone only. Keep #154, #157 and #164 open until the full LEG/physical provider matrix is evidenced.
