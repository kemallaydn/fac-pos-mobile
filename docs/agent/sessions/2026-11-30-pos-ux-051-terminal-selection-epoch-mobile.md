# POS-UX-051 | Same-origin terminal selection intent epoch
## STARTED (2026-11-30, GitHub-connected assistant)
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/304 (Refs open parent #177); resumed after completed PR #301.
- Verified mobile main: d42f74010505065d780d8a1a36267100fa8b3f91, zero open mobile PRs at START. Exact-main JS workflow #46465559292 SUCCESS; Source Contracts #46465559141 SUCCESS.
- Backend main: 952ca9c99d7b0dae546d489c5cece2ad83a05ad5, zero open backend PRs, verify workflow #46271050548 SUCCESS.
- Branch: fix/pos-ux-051-terminal-selection-epoch created from verified main. GitHub-only source writes, no local checkout or local uncommitted work inspected.
- Code risk (not a reported incident): T1->T2->T1 within the same eligible terminal list preserves origin/list identity. Old native Enter/search/radio callbacks may start stale T1 read-only GET before later response guard rejects it.
- Bounded objective: shared render-time selection intent epoch and synchronous invalidation on terminal choice/list reload; both Catalog and PriceLookup, light/dark tests; preserve current valid read-only requests.
- Not touched/NOT RUN: backend, hardware terminal SDK, PMS price/stock/VAT, payment/PSP/fiscal and release flags; physical Android, scanner/keyboard-wedge, TalkBack/200% font, provider/staging.
- Local TypeScript/ESLint/Jest NOT RUN. Both exact current PR HEAD JS/TypeScript/ESLint/Jest/HTTPS and Source Contracts SUCCESS, conflict-free merge required.
## NEXT
1. Implement shared selection intent guard, wire both views, add regression tests.
2. Update source/architecture and PROJECT_STATUS, commit IN_PROGRESS checkpoint.
3. Open PR, verify exact head CI before squash, leave broader #177 open.
