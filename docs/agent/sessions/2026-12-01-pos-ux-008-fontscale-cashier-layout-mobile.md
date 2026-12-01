# POS-UX-008 | Font scale safe tablet cashier columns

## STARTED — 2026-12-01 (GitHub connector)
- Existing issue: https://github.com/kemallaydn/fac-pos-mobile/issues/191, source-only partial. Physical tablet/handheld UX acceptance remains OPEN.
- Mobile main verified `aea3f7ea66610e2a77b6115af68414c072e24c4e`, exact main JavaScript #46638019611 SUCCESS (589/589 Jest), Source Contracts #46638019602 SUCCESS; no open mobile PRs.
- Backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`, latest backend workflow SUCCESS, no open backend PRs.
- Branch `fix/pos-ux-008-fontscale-safe-cashier-layout` created from exact mobile main. GitHub connector writes only; no local checkout/uncommitted workspace inspected.
- Current source `CashierWorkspace.getCashierLayoutMode(viewportWidth,tablet)` ignores the `fontScale` already returned by `PosAppShell.useWindowDimensions`. At 200% accessibility text scale, 1280dp tablet still creates wide three columns inside a content area capped at 980dp with 236dp sidebar. This may squeeze accessible labels/buttons. This is a source design risk, **not a physical screenshot observation**.
- Scoped goal: classify layout by usable content width after navigation/sidebar/padding and effective font scale. Keep exact existing 360/768/1100/1280 behavior at fontScale=1; downgrade to two or one columns as text grows. Do not duplicate CatalogPanel, basket state, money summary or route.
- Source tests: pure breakpoint/font-scale matrix + React TestRenderer live fontScale rerender, single catalog, disabled checkout, no fake price/stock, wide-only Fiyat Gör shortcut. Do not assert real 200% device correctness without operator acceptance.
- No backend, payment, PSP, provider staging, fiscal, native scanner SDK, pricing/stock/VAT, or release capability. Actual Android handset/tablet screenshots, physical scanner, TalkBack 200%-font NOT RUN.
- Local TS/ESLint/Jest NOT RUN. PR merge requires both exact-current-head GitHub Actions JavaScript/TS/ESLint/Jest/HTTPS and Source Contracts completed SUCCESS, conflict-free SHA-locked squash.

## NEXT
1. Update layout model/props and AppShell fontScale forwarding, add source tests.
2. Update design/status notes and session checkpoint; open PR.
3. Verify exact-head CI and repair any failure before squash; leave #191 open for on-device acceptance.
