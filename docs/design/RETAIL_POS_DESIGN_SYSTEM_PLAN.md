# FAC POS | Retail POS design system and market-first cashier delivery plan

Status: **TARGET/IMPLEMENTATION PLAN**, 2026-11-28; NOT a Figma approval, screenshot audit, tested device UX or checkout certification. Source brief: [MODERN_CASHIER_BRIEF.md](MODERN_CASHIER_BRIEF.md). Issue/backlog: [legacy feature matrix](../legacy-parity/FEATURE_MATRIX.md), especially LEG-009..030 and [modern UX epic](https://github.com/kemallaydn/fac-pos-mobile/issues/164).

## Product scope and design principles

One domain implementation supporting **supermarket/high-volume scan checkout**, small store, apparel/variant selling, handheld scanner terminals and landscape tablets. Same identity, catalog, basket, quote, authorization and payment-state rules; different **presentation profiles and permissions**, never separate ways to charge money. Do not copy legacy UI; reproduce verified business capabilities and improve clarity.

Optimize for speed, legibility, direct scan feedback, low cognitive load and clear irreversible decisions; not decorative gradients, animations or hidden destructive gestures. Turkish-first, accessible text and numeric rendering. Inputs from scanner, keyboard, touch and supported hardware must not fight for focus.

## Four stages, with exit criteria

### Stage 1 — shared component and token foundation (P0)

1. Audit current `src/design-system/posTheme.ts` and the direct StyleSheet usage in `PosAppShell`, catalog, terminal, scope and recovery components.
2. Define semantic color/type/spacing/radius/elevation/layout/status scales for **light and dark**. Retain existing token names via compatibility exports where possible; contrast-test **WCAG 2.2 AA** before locking tokens.
3. Extract tested components as needed: `PosButton`/destructive confirm, `PosTextField`, `ScannerInput`, `QuantityControl`, `PosModal`/approval sheet, `PosListRow`, `MoneyValue` (render trusted canonical amount only), `StatusBadge`/`HoldBanner`, `ScopeStrip`, `EmptyState`, `ErrorState`, `LoadingState`, `DeviceStatus`, `BottomActionBar`. No fake financial actions.
4. Document variants, disabled/press/busy/focus/voice semantics, TalkBack labels/order, large text, on-screen and hardware keyboard behavior. Add isolated component tests and screen usage examples.

**Gate:** reusable components consumed by one real safe screen; no duplicated critical status mapping; minimum touch target **56dp** where feasible (64dp payment keypad target); accessible focus/error semantics. A token file alone does not complete Stage 1.

### Stage 2 — market cashier as the visual reference (P0/P1)

The reference task is **scan -> verified catalog identity -> read-only basket -> visibly unavailable checkout until signed canonical quote and authorized terminal exist**. Later, verified backend and provider acceptance unlock stages, not client-side assumptions.

**Tablet landscape** (`>=768dp` current layout threshold, validate with actual devices): persistent session/store/terminal and network state; category/search **left**, scan + big, high-density basket **center**, trusted total and action rail **right**. Target proportions approx **22/46/32** from current brief, tuned for available screen width. Product rows must stay readable with 30+ line items and support scroll without losing the summary.

**Handheld** (~360–480dp): single-column scanner-first entry with explicit manual mode; scrollable basket, count/units and high-contrast feedback; sticky bottom trusted total + checkout action **only when backend verified**. No hidden swipe dependency for cancellation. A kg/gram editor is permitted as a disabled/placeholder visual state until approved scale/quantity policy exists.

**State matrix (both layouts, every relevant component):**

| State | Visual rule | Never imply |
| --- | --- | --- |
| Empty / no authorized store | guide login/store selection, no trusted basket | active terminal or price |
| Loading | visible progress, bounded request, duplicate submit prevented | backend completion |
| Identity found | name/stock code/barcode plus count; no fabricated price | sale price or stock |
| Not found / denied | distinguish 404/no result from 403/scope problem | zero-price product |
| Offline / timeout | error + safe read-only retry where authorized | payment failed or safe to recharge |
| UNKNOWN / HOLD | high-contrast text, inspect-only recovery path | failed charge or successful sale |
| Quote expired / price changed | display verified state, require new quote | still-valid total |
| Payment approved, receipt failed (future) | separate charge vs print status | permission to recharge or duplicate receipt |

Produce **phone + tablet**, **light + dark**, fresh/empty/loading/denied/error/UNKNOWN/HOLD variants and a focus flow for every PR. Use sanitized fixture data; never real card or customer data. Do not mark a screen accepted from a generated mock or Figma frame alone.

### Stage 3 — LEG-to-screen binding (iterative)

Every legacy `LEG-###` gets a screen/interaction owner, corresponding backend contract or explicit external block, responsive design state and test. Reference [legacy execution playbook](../legacy-parity/LEGACY_FEATURE_EXECUTION_PLAYBOOK.md). Build e.g. Price Lookup, returns, reports, customer/KVKK, campaigns and settings on the established design system. Reuse component primitives; do not mutate business rules to fit a visual mock.

### Stage 4 — acceptance on real terminals

Verify Android SDK/vendor SDK compatibility, scanner HID/Enter/double-trigger and input retention, printer/power loss, scale units, connectivity, tablet rotation/resize, TalkBack/large text and real POS payment/recovery **only with approved sandbox/hardware**. Device/operator performs physical verification; AI documents scripts and evidence, not invented results.

## Screen-oriented delivery map

| Ref | Candidate LEG linkage | Minimum modern screen evidence | Critical gate |
| --- | --- | --- | --- |
| UX-01 Auth/scope | LEG-001..008 | login errors, role/store, session expiry, no terminal claim | authenticated store/terminal |
| UX-02 Scan/Fiyat Gör | LEG-009..020 | manual barcode, double Enter, result/error, scanner focus | PMS identity + scanner hardware |
| UX-03 Basket/Kasa | LEG-021..032 | row edits, undo, quantity, empty/list, tablet rail | scope, approved quantity policy |
| UX-04 Offer/quote | LEG-033..042 | exact price/tax/campaign trace, stale quote | authoritative price/stock/tax |
| UX-05 Payment | LEG-043..060 | tender selection, remaining, unknown/HOLD | approved issuer/PSP |
| UX-06 Receipt | LEG-061..062 | fiscal/print/sharing status independently | signed receipt and printer |
| UX-07..10 | map exact remaining IDs | returns, customer, reports, devices | per provider/role/SDK policy |

**The ranges are guidance**, not a substitute for the 145-row feature matrix. Never close an issue solely from a screenshot.

## Profile strategy

- **Market:** continuous scanner, dense high-contrast basket, weight/unit validation, cashier totals, big actions.
- **Apparel:** searchable variants and staff/customer operations **only where approved catalog/permissions allow**.
- **Handheld:** single column, hardware key interoperability and thumb-reachable controls.
- **Tablet:** category rail, always-visible basket, guarded action rail.
- Choose profile from explicit product configuration and screen constraints; server retains role, price, tax, discounts and terminal authority. **Never guess business mode from vendor device or local store name.**

## Design PR definition of done

Design note + token/component mapping; runnable screen state fixtures; tests for accessibility labels/disabled states/scope isolation; phone/tablet screenshots or explicitly **NOT CAPTURED**; 200% text, dark/light and TalkBack checks or clearly PENDING DEVICE; exact-head CI; no screenshot-only claims of certification. Existing `MODERN_CASHIER_BRIEF.md` is the intended specification; screen QA must compare rendered implementation to approved states.

## Initial safe implementation slices

1. Shared semantic status/typography/input/button primitives, migrate one screen without changing business behavior.
2. Separate tablet/handheld Kasa shells while keeping one catalog basket source and existing testIDs.
3. Scanner-first focus/Enter interaction tests (source first; physical later), empty/timeout/denied/HOLD state coverage.
4. Follow backend-approved catalog/quote contracts; only then expose financial totals/checkout behind verified feature gates.

