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

## IN_PROGRESS checkpoint (2026-11-30)
- Shared `src/features/terminal/useTerminalSelectionEpoch.ts`: 032fe2960b2daffaa62762b75df76f4ae0622ad8.
- Catalog integration `src/features/catalog/CatalogPanel.tsx`: 1029bb1293ea0d48fbf52a5c75668c41014dde35.
- Fiyat Gör integration `src/features/price-lookup/PriceLookupPanel.tsx`: ee2c9612adb6f8e861c23543ccf2c2dbcc18de47.
- Light/dark regression tests: Catalog 5ab596aaaccdd84b2ea8e69bc77c1484e0c7c089; PriceLookup 5ff4d7f905d000993a572011384097d098be2752.
- Architecture note 46f8bfae72be899446af41e395c9dcca5c4b9f57; PROJECT_STATUS 9c7788180a5a8eb2d06ce6abd23da7a25c7ab9f0.
- No backend/SDK/payment changes, native/device/staging NOT RUN. Local JS, TypeScript, ESLint, Jest NOT RUN; exact PR HEAD CI pending.
- NEXT: open PR, read both exact-head workflows, repair failure without bypass, squash only if green and mergeable.
