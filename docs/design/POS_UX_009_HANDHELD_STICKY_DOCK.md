# POS-UX-009 | Market-first phone Kasa: fixed, unpriced checkout status

Issue [#206](https://github.com/kemallaydn/fac-pos-mobile/issues/206), parent [market Kasa #164](https://github.com/kemallaydn/fac-pos-mobile/issues/164). This implements a bounded source milestone from [the market cashier brief](MODERN_CASHIER_BRIEF.md) and [responsive layout #191](POS_UX_008_MARKET_CASHIER_LAYOUT.md); not a proven screenshot/device UX or financial authorization.

## Resulting source design

Before: at 360–767dp the scanner and entire scrollable basket appeared before the large `CashierOverview`, so no always-visible amount/payment status existed. Tablet source has an inline overview with 2-/3-column layouts.

After:
- `src/features/cashier/CashierHandheldDock.tsx` is a compact **presentational** read-only dock, derived only from the existing caller-provided `CatalogDraftLine[]` and verified `scoped` presentation flag. It displays total line count, total unit quantity and **Ödenecek tutar: Kullanılamıyor**. A `PosActionButton` stays visibly **disabled** with 56dp minimum touch target and no handler. Palette uses light/dark semantic caution tokens and groups the complete unverified-money explanation in the accessible amount label.
- `src/app/PosAppShell.tsx` renders the dock **only** for `route='operations' && !tablet`, between global `ScrollView` and bottom phone navigation. It **does not** create a second basket, react state, price quote, payment button handler, backend request or stored identity. The same `basketHistoryReducer` supplies scanner, CatalogPanel and dock; `describeCashierScope` supplies existing valid session/store projection.
- `src/features/cashier/CashierWorkspace.tsx` adds optional `inlineSummaryMode: 'full' | 'recent-only'` defaulting to **full** for all existing/direct callers. Only the phone AppShell passes `recent-only`, keeping the recent-product list in the scroll area while moving **only the payment/amount/count status** into the persistent dock. Tablet/direct workspace remains unchanged. This explicitly fixes a Jest regression where hiding the entire inline overview also hid `cashier-recent-*` needed for undo feedback.
- The stable IDs `cashier-line-count`, `cashier-quantity-count`, `cashier-amount-unavailable`, `cashier-payment-disabled` belong to the single phone dock; on tablet, the original `CashierOverview` retains them. No product identity is visible in the phone dock. When `scoped=false`, even old cached basket lines are ignored for counts.
- No trusted monetary value, zero-price fallback, currency symbol, POS terminal certification, stock, VAT, fiscal receipt or payment readiness exists. Recent identities remain in the scrolling summary and the catalog keeps the main basket; the pinned dock repeats neither identity details nor a second payment action.

## Source tests and device acceptance

| Case | Proof / gate |
| --- | --- |
| Phone dock light/dark palette, accessible warning, no currency, disabled button, >=56dp | `__tests__/CashierHandheldDock.test.tsx` |
| Scoped counts track the one caller basket; denied/expired scope hides prior counts/identities | `__tests__/CashierHandheldDock.test.tsx` |
| Phone route Kasa has exactly one amount/payment ID; switching to PriceLookup/Settings removes dock | `__tests__/App.test.tsx` |
| Direct CashierWorkspace retains original inline overview by default; phone recent-only preserves product/undo history but omits duplicate monetary status | `__tests__/CashierWorkspace.test.tsx`, `__tests__/CashierOverview.test.tsx`, `PosBasketUndoShell.test.tsx` |
| Tablet 768/1100/1280, source-level basket, scanner, undo, auth and role lock regression | Existing `CashierWorkspace.test.tsx`, `App.test.tsx`, `PosBasketUndoShell.test.tsx` |
| TypeScript, ESLint, Jest and source-contract CI | Require **exact-head** GitHub Actions successful before merge and record run IDs |
| Actual 360dp / 480dp portrait + landscape, device keyboard/IME visibility, scanner focus and scroll obstruction | **NOT RUN**. User/operator screenshots and hardware checks required |
| TalkBack, 200% font, input keyboard reopened, navigation bar/soft-keys, large basket scroll, battery/device performance | **NOT RUN**, design acceptance open |
| PMS price/stock/VAT, terminal provisioning, PSP/TMS/fiscal and receipt | **NOT ENABLED / NOT TESTED**, outside source scope |

## Follow-up

A fixed bottom surface **can reduce the visible scanner/basket height** on a 360dp handset, especially when a software keyboard is open. Real-screen acceptance must check that barcode input can receive keyboard-wedge events and remains reachable; if it fails, a separate keyboard-aware presentation issue is required. Never silently mark it PASS based on Jest. Keep #164, LEG-131 and related device/provider issues open until their full acceptance criteria are met.
