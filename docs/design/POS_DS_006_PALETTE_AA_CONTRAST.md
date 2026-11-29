# POS-DS-006 | Retail POS semantic palette contrast regression

Source-only Design System accessibility slice under [LEG-137 / issue #160](https://github.com/kemallaydn/fac-pos-mobile/issues/160), [market Kasa epic #164](https://github.com/kemallaydn/fac-pos-mobile/issues/164), [retail design-system plan](RETAIL_POS_DESIGN_SYSTEM_PLAN.md) and [modern cashier brief](MODERN_CASHIER_BRIEF.md). **Not** a completed Android/WCAG accessibility audit or tested hardware design.

## Actual source

- `src/design-system/posTheme.ts` holds the two existing light/dark semantic palettes and 56dp minimum touch target. No token or source runtime style has been changed in this small test-only milestone.
- New `__tests__/PosPaletteContrast.test.ts` calculates **relative sRGB luminance** with the standard linearization `C <= 0.04045 ? C/12.92 : ((C+0.055)/1.055)^2.4`, then the exact `(Llighter+0.05)/(Ldarker+0.05)` ratio for 10 explicit semantic foreground/background pairs per theme.
- Required source threshold: **4.5:1** WCAG AA contrast for regular-sized text, not just large headings. Tests cover `ink` on canvas/surface/surfaceAlt, `muted` on canvas/surface/surfaceAlt, selected `accent` on accentSoft/surface, `caution` on cautionSoft and primary surface-colored text on accent. Tests reject alpha/malformed hex instead of silently defaulting an invalid color.
- In the currently committed palette, the lowest among the previously inspected key pairs is **light accent on accentSoft (~5.25:1)**. The pure test must re-evaluate actual source tokens in CI on each change; never use this written observation instead of a fresh run.
- This guards against ordinary new themes accidentally reducing tab/notice/input text below the normal-text AA threshold, without installing a new dependency.

## Not verified by a palette ratio test

- Rendered colors from opacity, disabled states, elevation, transparent overlays, photography or platform tinting: NOT covered. Disabled interactive elements can have different WCAG obligations; these tests do not certify their user experience.
- Actual 360/480/768/1100/1280dp screenshots, 200% font, screen reader/TalkBack order, external keyboard focus, barcode scanner on physical Android, 56dp physical tap size or high-contrast OS settings: **NOT RUN**. Image/screenshot inspection and a device matrix must be completed by the operator.
- Legacy role-based menu visibility, approved provider terminal, PMS price/stock/tax, PSP/fiscal payments/receipts: **NOT RUN / NOT ENABLED**. No financial command or backend API was changed.
- A test passing the numeric AA threshold does not establish complete WCAG 2.2 compliance, WCAG AAA, accessibility of the whole POS screen or LEG-137 acceptance.

## Evidence gate

Required PR exact-head mobile GitHub Actions JavaScript baseline (TypeScript, ESLint, Jest) plus source contracts must both complete SUCCESS before merge. Existing `PosNotice`, `PosActionButton`, `CashierOverview`, `App` tests remain in the suite. Source acceptance is partial; LEG-137 #160 and market #164 remain open for physical UX and hardware evidence.
