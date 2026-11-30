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