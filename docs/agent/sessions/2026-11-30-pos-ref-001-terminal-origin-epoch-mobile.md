# POS-REF-001 | Current-origin terminal epoch fence

## START (2026-11-30T14:12:07.210Z)
- Mobile repository: kemallaydn/fac-pos-mobile; branch `fix/pos-ref-001-terminal-origin-epoch` created from verified main `e25aeb2b38d3149ef5c238a29b1e8dc6493bc708`. Backend main unchanged. No open PRs at START. Latest main CI JavaScript #46434002338 and source contracts #46434002077 both SUCCESS on the exact SHA, Jest 531/531 PASS (67 suites).
- Parent source issue #177 (OPEN). Merged #181 shares read-only injected `createEligibleTerminalLoader`; merged #203 shares `EligibleTerminalChoices` view. #177 remains partial because React scope/state guards are not consolidated; physical Android/terminal pairing/PSP are NOT VERIFIED.
- Source risk: both CatalogPanel and PriceLookupPanel compare old callbacks by URL text/session/store references. After origin A->B->A (especially same operator/store), an old retained terminal handler or old list stored in React state can look current before effect cleanup. This is an unverified source-code race, not a reported production incident.
- Narrow scope: shared per-mount immutable origin/session/store epoch hook, bound loaded candidate list to that identity; reject old native terminal callbacks, load completion and barcode/lookup actions from prior epoch in both screens. Preserve current manual terminal loading, authenticated authorization, barcode Enter, basket clear guard, testIDs and price/payment disabled.
- Planned files: `src/features/terminal/useTerminalScopeIdentity.ts`, CatalogPanel, PriceLookupPanel, `__tests__/CatalogTerminalPicker.test.tsx`, `__tests__/PriceLookupPanel.test.tsx`, architecture note, PROJECT_STATUS and this session.
- Local repository checkout, TypeScript, ESLint, Jest NOT RUN at START. Merge only exact PR HEAD JS/TS/ESLint/Jest/HTTPS and Source Contracts finished SUCCESS, conflict-free. Real Android, physical scanner/keyboard, TalkBack/200% font, provider/staging, real terminal and PSP/fiscal NOT RUN.

## NEXT
- Implement shared epoch guard and test A->B->A stale events in both screens.
- Open narrow partial #177 PR, verify exact head CI, squash if both workflows green, verify push CI, keep parent #177 open for uncompleted shared orchestration/device acceptance.
## CHECKPOINT (2026-11-30T14:15:43.708Z) | IN_PROGRESS
- Shared epoch hook `src/features/terminal/useTerminalScopeIdentity.ts` commit `f83515f5def13eaec171473ae113ba513523f968`.
- Shared candidate state `src/features/terminal/useEligibleTerminalState.ts` commits `59830be8a1ba721e669f30fd5fcef57d1b0c205b` and `3d3d3a28f3d34c7627b687ed1545702a48ddb17a`.
- Catalog `src/features/catalog/CatalogPanel.tsx` commit `6d3723ee60dbec444a9b086c222330673514cdfd`: current epoch and snapshot guard on load, candidate choice, scoped barcode/FOUND/focus, preserve basket clear.
- Price Lookup `src/features/price-lookup/PriceLookupPanel.tsx` commit `388819bebf295d6e78d06fa55b5890b95187c04b`: replace local list+scope state with shared candidate snapshot, gate load/change/lookup and focus.
- Jest `__tests__/CatalogTerminalPicker.test.tsx` commit `ba0ca8d0b5db53c3bfe1fe5890961b5fd03b1082` and `__tests__/PriceLookupPanel.test.tsx` commit `1e8690bacbca735177a94ae30809cdb775facb9d`: A-B-A stale buttons and refreshed same-ID candidate event regressions, both themes.
- Architecture note `docs/architecture/POS_REF_001_SHARED_TERMINAL_CHOICES.md` commit `52c0b3b2852e910ba6c293c83f099abd02e2c41b`; PROJECT_STATUS commit `26eff864cfcc9dc3a4d55407e57a547e71136ccf`.
- Local TypeScript/ESLint/Jest NOT RUN. Exact-head CI pending. Physical Android/scanner/TalkBack/200%-font/approved staging/provider/PSP NOT RUN. No financial/stock/tax/payment/SDK authority changes. #177 partial/open.
- NEXT: PR + exact-head JS and Source Contracts; repair CI failure; squash only both SUCCESS and review mergeability, verify new main.