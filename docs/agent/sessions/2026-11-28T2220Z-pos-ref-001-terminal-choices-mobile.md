# POS-REF-001 | Shared read-only terminal choices | START

| Field | Snapshot |
| --- | --- |
| Session | 2026-11-28T2220Z-pos-ref-001-terminal-choices-mobile |
| Agent | ChatGPT connected GitHub |
| State | PAUSED_CI |
| Started UTC | 2026-11-28T22:17:56.237Z |
| Repo / branch | kemallaydn/fac-pos-mobile / `refactor/pos-ref-001-shared-terminal-choices` |
| Main at branch | `f46cf7c05a9bf6f433f2797a81eede8262690362` (source scanner #198 merged after two green exact-head workflows) |
| Backend last observed | `12497075e0dc86341c944021bdd1f64444a725fb` (NOT RECHECKED; not changing backend) |
| Issue | https://github.com/kemallaydn/fac-pos-mobile/issues/177 (existing POS-REF-001 parent, partially delivered shared loader #181) |
| Parallel PRs | #200 Kasa EmptyState CI in progress; #202 basket line CI queued; source paths are distinct aside from CatalogPanel disjoint ranges |
| Source inspected | `features/catalog/CatalogPanel.tsx`, `features/price-lookup/PriceLookupPanel.tsx`, `features/terminal/eligibleTerminalUseCase.ts`, issue #177 |
| Original actor/store/terminal boundaries | Existing `createEligibleTerminalLoader` and `terminalIsEligible` remain authoritative at application/UI admission respectively |

## Objective

- Add a small, **presentational-only** `features/terminal/EligibleTerminalChoices.tsx` reusable by both CatalogPanel and PriceLookupPanel. Preserve `catalog-terminal-choices` / `catalog-terminal-choice-*` and `price-lookup-terminals` / `price-lookup-terminal-*` testIDs, radio selected state, accessible Terminal label and 56dp target.
- Remove duplicate terminal mapping JSX from both panels, but DO NOT move/rewrite auth, store/terminal list loading, selection, in-flight cancellation, valid scope, backend calls, scanner focus or pricing. Each parent still checks server-returned `terminalIsEligible`.
- Add isolated light/dark state/pressed-selection tests, ensure all existing `CatalogTerminalPicker` and `PriceLookupPanel` suite continue under exact-head CI.
- Source change **does not** certify a physical or financial terminal, quote or payment. No native SDK/PSP/PMS/fiscal, no real device, no local test run.

## Next

1. Implement generic presentational list with catalog/lookup presentation variants and integrate the two existing callsites.
2. Add tests/docs/status and this session CHECKPOINT, open issue-linked PR.
3. Verify exact-head JS/TS/Jest and source-contract CI, repair if needed and squash only after completed SUCCESS. Keep issue #177 open for shared UI state/hardware acceptance.

## CHECKPOINT | 2026-11-28T22:19:18.561Z | IN_PROGRESS source committed, PR/CI pending

- Added `src/features/terminal/EligibleTerminalChoices.tsx`, a light/dark 56dp accessible radio list for **server-returned** eligible terminal candidates. Visual variants preserve catalog and read-only Fiyat Gör spacing. The component owns no session/API/terminal/device state.
- `CatalogPanel.tsx` and `PriceLookupPanel.tsx` now render that list using exact original testID prefixes; still call the original independently guarded `chooseTerminal` functions and `terminalIsEligible` on visible returned candidates. No action, currency, provider, stored terminal or payment state activated.
- Added `__tests__/EligibleTerminalChoices.test.tsx`: both variants, selected/read-only radio semantics, 56dp/semantic theme, pressed callback candidate and empty-list forged-ID rejection; preexisting `CatalogTerminalPicker.test.tsx` and `PriceLookupPanel.test.tsx` remain unchanged.
- Detailed architecture/QA note at `docs/architecture/POS_REF_001_SHARED_TERMINAL_CHOICES.md`; append-only PROJECT_STATUS and IMPLEMENTATION_PLAN entries. Last pre-checkpoint source+docs commit `fb04da97c9e7135f19e95fde6d5fb3c122d1d28b`.
- Parallel #200 EmptyState **MERGED** to main `4a1adaef94470f53d8249ff1a31041793957b139` after exact-head JS/source CI green. #202 basket row remains open JS CI in progress, separate CatalogPanel hunk. Recheck mergeability on PR open.
- Local Android/TypeScript/Jest/device **NOT RUN**, require exact PR head GitHub CI. Terminal physical/certified PSP, PMS pricing, tax, stock, real payment and fiscal are NOT ENABLED.
- NEXT: (1) open refs #177 PR and inspect overlap after #202; (2) verify required current head JavaScript/Jest/type and source contract CI, repair if any; (3) merge only both successful and post actual main SHA/remaining #177 gates in PR comment.

## CHECKPOINT | 2026-11-28T22:23:46.661Z | PAUSED_CI after main reconciliation

- PR: https://github.com/kemallaydn/fac-pos-mobile/pull/203, refs existing #177. Authenticated Kasa and read-only Fiyat Gör still retain the exact trusted terminal scope and stale-response guards. Shared `EligibleTerminalChoices` is presentational, not device/payment authority.
- Independent #200/POS-DS-005 already merged into main `4a1adaef94470f53d8249ff1a31041793957b139` with green exact-head CI. Independent #202/POS-ARCH-003 basket row merged into main `afb641b094c81100170217e5e7deec05a5286ad7` with green exact-head CI after safe source reconciliation.
- Original #203 PR branch was based on prior main and became unmergeable due append-only PROJECT_STATUS/IMPLEMENTATION_PLAN collisions and #202's CatalogPanel modifications. Rebuilt exact original terminal-list source on **current main**, preserving `CatalogBasketLine` and both earlier status sections. Verified all five independently replayed files byte-for-byte, all three components in updated CatalogPanel, and 8-file branch diff with main behind=0. Temporary reconciliation branch: `reconcile/pos-ref-001-after-basket-line`.
- Moved PR #203 branch via expected SHA guarded ref update `384383ae5badbf662cf9822742de62d4c2e134c3` to rebuilt head `d31fc0f6632e2a5f17279c6c17b9f6b45d25925e`. This checkpoint commit is a newer head; **all required JavaScript/Jest/TypeScript and source-contract GitHub Actions must run on the actual current PR HEAD** before merge. No earlier successful CI counts.
- Local JSX, Android, physical terminal, TalkBack/200% font, PMS/PSP/stock/tax/fiscal/real payment NOT RUN/NOT ENABLED.
- NEXT 1: fetch actual PR #203 head and required CI run IDs; investigate any TypeScript/Jest/source failure.
- NEXT 2: after every check on same HEAD completes SUCCESS, verify mergeable and squash with expected-head guard.
- NEXT 3: post final main SHA and source-level acceptance, keep parent technical issue #177 and UX/device gates #164 OPEN.
