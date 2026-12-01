# POS-REF-001 | Shared, sanitized eligible-terminal list error messages

## STARTED | 2026-12-01
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/310; parent https://github.com/kemallaydn/fac-pos-mobile/issues/177 stays OPEN.
- GitHub connected assistant; branch `fix/pos-ref-001-shared-terminal-list-notices` from exact verified mobile main `68c81fe5e39ac0097b12d81c1fa3f9631c2fff32`. No local checkout / uncommitted workspace inspected; all source edits committed through GitHub.
- Backend main verified `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`, 0 open PRs. Mobile main JS workflow #46631723912 and Source Contracts #46631723898 SUCCESS on exact main SHA; 0 open mobile PRs.
- Source issue: `CatalogPanel.loadTerminals()` and `PriceLookupPanel.loadTerminals()` currently reuse product-error description. A malformed terminal response or generic HTTP error displays a product/price failure although the terminal list failed. TIMEOUT notices differ between screens. This is a code-review observation, not a reported field issue.
- Bounded change: share sanitized, terminal-specific error notice classifier, use only for eligible list GET; product lookup messages, read-only HTTP contract, source testIDs, current terminal state, rapid duplicate/stale guards unchanged. Add pure + light/dark regression.
- No backend, vendor/native SDK, payment, PSP/TMS, price/stock/VAT, fiscal, release, or real terminal capability. Physical Android/scanner/keyboard, TalkBack 200% font, approved staging/provider NOT RUN.
- Local tests NOT RUN. Merge only if exact current PR-head JS/TypeScript/ESLint/Jest/HTTPS AND Source Contracts both completed SUCCESS with no conflict, SHA-locked squash.

## NEXT
1. Implement shared notice model and use exclusively for terminal-list load errors.
2. Add pure and light/dark component tests, update design/status docs and checkpoint.
3. Open PR, inspect exact-head CI, fix failures before merge, preserve #177 hardware gates.

## IN_PROGRESS | 2026-12-01 checkpoint
- Created shared sanitizer `src/features/terminal/terminalListErrorModel.ts`, commit `6eaaf2acdd7aacc4113d21bd6f7384c2c9a5be9f`; seven `PosApiFailure` kinds and unknown exception, no leaking messages/status or financial inference.
- Kasa uses sanitizer only in list catch: `src/features/catalog/CatalogPanel.tsx` commit `5ce48f41dd0c44e97dab50b768ca6bab6298cf83`.
- Fiyat Gör uses sanitizer only in list catch: `src/features/price-lookup/PriceLookupPanel.tsx` commit `28a4e8620e54a585f56fee1c68d33ff178ddbff4`.
- Pure unit tests `__tests__/TerminalListErrorModel.test.ts` commit `158d4a8cd8243f1d36c638dc9a311ccbe0078ebc`; light/dark client-failure + manual-retry matrices extended in Catalog `888285cde19c311197a28b0f93fe201cf1c3b338`, PriceLookup `4f7c66a3513c657a552fd9a1e00d682f4ac8cfe5`.
- Architecture `1dfd40bd2f0549e2a9ce208feef28df367f58183` and PROJECT_STATUS `fe0ff3ea7cae0da3581c9b44ff47920da569fc31` updated. Original product lookup errors and payment authorization unchanged.
- Local TypeScript, ESLint, Jest NOT RUN. GitHub CI only after PR; exact current PR HEAD JS/TS/ESLint/Jest/HTTPS and Source Contracts both SUCCESS required before squash.
- No backend, real scanner/Android/provider, finance/PSP, native SDK or staging testing. Parent #177 remains OPEN.

## NEXT
1. Open small PR for issue #310, check exact head CI and fix failures before merge.
2. Verify SHA/clean merge, squash only with both CI SUCCESS; inspect new main push CI.
3. Preserve #177 physical device/provider acceptance as NOT RUN / OPEN.
