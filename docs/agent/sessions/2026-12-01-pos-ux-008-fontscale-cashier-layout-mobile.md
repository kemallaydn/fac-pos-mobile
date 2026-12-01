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

## IN_PROGRESS checkpoint 2026-12-01
- Shared layout model: `src/features/cashier/CashierWorkspace.tsx` takes optional `fontScale` (default 1), counts sidebar/padding/capped body, downgrades oversized text from three to two/one columns; commit `aae93bf4caa63af42491783e2fd09ed5ccbb01ec`.
- AppShell passes live `useWindowDimensions().fontScale`; commit `7988842e54349dbba16b1bb95a266c8221b54613`.
- `__tests__/CashierWorkspace.test.tsx` adds font-scale decision cases, invalid scale and light/dark live 1x->2x->1x reflow with one catalog and disabled payment; commit `5e31022bfc7210725cebe35333ded6ca42643cfa`.
- Project status `1441e630e1e130a0419884db0ce7b473bd769d80` and UX note `ddb2dc2b4816fe5b4c95bdbfb9ae45f4a22deb35` updated. No native or business-domain change.
- Local TypeScript/ESLint/Jest NOT RUN; CI exact HEAD must prove behavior before merge.
- NEXT: open #191 partial PR, check exact-head two workflows and fix any failure. Source-only scope; no Android/200%-font/TalkBack/real scanner/staging evidence.
