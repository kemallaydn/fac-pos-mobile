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
