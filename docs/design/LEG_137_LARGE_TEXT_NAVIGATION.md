# LEG-137 | Large text and phone/tablet navigation accessibility (source-only)

**Source parity issue:** [LEG-137 / #160](https://github.com/kemallaydn/fac-pos-mobile/issues/160). This document is a bounded source-code milestone, **not** a completed accessibility audit or physical Android acceptance.

## Frozen legacy source characterization

The pinned read-only `kemallaydn/mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Settings/Tablet/index.js` renders tablet settings buttons inside a 75%-width container with two 50% columns. It includes an icon-only back affordance, a password-protected "other settings" modal and conditional PAYCORE/PAX vendor native menus based on POSM flags. The file itself has no explicit font scaling, dark-mode, accessible label/order or short-height viewport tests. Legacy behavior is **observed**, not evidence that the layout passes 200% Android font size or TalkBack. We do not migrate provider SDK, password menu or payment controls.

## Implemented source slice

- Existing `src/design-system/posTheme.ts` light and dark semantic palettes are **unchanged**. The 20 text/color comparisons for WCAG AA normal text already covered by `__tests__/PosPaletteContrast.test.ts` remain in place. Color tokens alone do not ensure complete screen contrast or accessibility.
- `src/app/navigation/PosNavigationMenu.tsx` takes an optional `fontScale` (default 1 for existing callers) and uses the live RN `useWindowDimensions().fontScale` from `PosAppShell`. On phones, at **fontScale >= 1.6**, four nav buttons wrap from one row into two equal-width rows; at smaller scales original one-row behavior is retained. Each actual pressable stays at or above the design token's **56dp** touch minimum. Tab labels explicitly `allowFontScaling` and do **not** clamp the number of lines. Accessible tab role, label, hint and selected state remain unchanged.
- Tablet navigation stays a single vertical list, with full accessible hints and scaling. The sidebar now uses a bounded `ScrollView` under its logo so an enlarged list can scroll on shorter device viewports. Navigation visibility remains defined by LEG-136 scoped-role policy: enlarged text never reveals hidden operational tabs.
- `PosAppShell` Başlangıç/Kasa/Ayarlar plus existing section labels, and `PriceLookupPanel` Fiyat Gör, now explicitly expose React Native `accessibilityRole="header"` for screen-reader heading navigation. Existing routes, display text, IDs and financial disabled buttons remain intact.
- No new network/API/backend call, authentication, money, provider, payment, refund, scanner, printer, native module, package, or feature flag. No barcode scanning/keyboard focus changes.

## CI source evidence

| Test | Checks |
| --- | --- |
| `__tests__/Leg137LargeTextNavigation.test.tsx` | Light/dark; phone scale 1, 1.59, 1.6 and 2; invalid scale fail-safe; four routes and role-visible subset; full Text scaling/no clipping prop; >=56dp touch size; tablet vertical accessible hints |
| `__tests__/App.test.tsx` | Screen heading roles across the four existing routes, old Kasa disabled payment, manual Settings ping, original session onboarding |
| Existing `__tests__/PosPaletteContrast.test.ts` | 20 AA contrast token pair assertions across light/dark; invalid hex rejected |
| Existing `__tests__/PosNavigationMenu.test.tsx`, `PosNavigationRole.test.tsx` | Tab selection/hints, 56dp, role restrictions and phone/tablet baseline |

**Merge gate:** exact PR HEAD Mobile JavaScript (Node/TypeScript/ESLint/Jest/HTTP) and source contract workflow both complete SUCCESS; mergeability confirmed; never use an earlier commit's green checks. Local JS or Android runs were **NOT RUN** from connected source API.

**Physical acceptance still required:** 360, 480, 768, 1100 and 1280dp screenshot tests, 200% device font and TalkBack focus order/announcements, short-height tablet scroll, hardware scanner wedge/keyboard overlays, accessible color contrast after opacity/disabled styling, actual tap targets, certified provider/TMS/PSP/fiscal contract and staging roles. Source style checks **cannot** prove no pixel clipping in a real device. LEG-137 matrix remains only **P (partial source)**, not full WCAG/WCAG 2.2 or LEG acceptance; leave #160 OPEN.
