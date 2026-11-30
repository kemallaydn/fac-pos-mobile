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

## CI repair checkpoint (2026-11-30)
- Original PR #305 head b681201e814582a8eb15047739bfb5e6981a3387: JavaScript run #46483301468 FAILED in Jest (544/545, 66/67 suites); Source Contracts had not yet finished at that check. TypeScript and ESLint SUCCESS.
- Failing baseline `Leg010PriceLookupRefocus`: first terminal choice and first barcode onChangeText in one React batch expected one read-only GET but the new choice fence rejected the legal text event. Do not weaken this regression.
- Repair: shared guard has one input-only bridge from unselected terminal to first terminal in the SAME React render batch. It cannot authorize stale Enter/search/radio; new render clears bridge, T1->T2->T1 still revokes.
- Commits: hook 9a3f194456f741b7fbd00a2e91b75ec8325e075d, PriceLookup 9a2f5818239562775286bdd033e72ce93b6241bd, Catalog 601311aceda2c3212aa0f1d0f4d97e7ae1bfce3c; same-batch + stale tests Catalog 3a66d4f45438a49105b197372fc0488db507084f and PriceLookup a5273bac7f85232f24de9625c173b60bcb915ae5.
- Updated PROJECT_STATUS and architecture to document the narrowly scoped exception; full exact-head CI must be repeated. Backend and financial flags unchanged. Physical scanner/Android/provider NOT RUN.
