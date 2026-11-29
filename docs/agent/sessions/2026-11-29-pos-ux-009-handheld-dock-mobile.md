# POS-UX-009 | Handheld market Kasa sticky unpriced dock | START

| Field | Verified session baseline |
| --- | --- |
| Session | 2026-11-29-pos-ux-009-handheld-dock-mobile |
| Agent | ChatGPT GitHub connector |
| State | PAUSED_CI |
| Date (Europe/Istanbul) | 2026-11-29 |
| Repo / branch | kemallaydn/fac-pos-mobile / `feat/pos-ux-009-handheld-unpriced-dock` |
| Mobile main | `62336046b3d17895678d46b6a9466bfba83227d5`, GitHub compared IDENTICAL with main |
| Backend main | `12497075e0dc86341c944021bdd1f64444a725fb`, IDENTICAL, not touched |
| Open PRs at START | 0 mobile / 0 backend (GitHub searches) |
| Open issues | Mobile search returned capped 100 (exact total unknown), backend 64 |
| Issue | https://github.com/kemallaydn/fac-pos-mobile/issues/206 (POS-UX-009); parent market #164, prior responsive #191, LEG-131 #154 |
| Source inspected | `PosAppShell.tsx`, `CashierWorkspace.tsx`, `CashierOverview.tsx`, source tests and market Kasa design briefs |
| Agent entrypoint | AGENTS.md -> AI_HANDOFF.md -> SESSION_STATE.md -> docs/agent/SESSION_PROTOCOL.md -> latest PR/issue comments |

## Objective

Build one always-visible, **unpriced and disabled** handheld checkout status dock inside PosAppShell but **outside** scrollable Kasa content, above phone navigation. Suppress the existing inline CashierOverview only for the AppShell handheld variant to prevent duplicated amount/payment status. Keep the direct workspace default rendering and tablet layout/tests untouched. Counts derive exclusively from the one existing basket; unverified scope masks stale quantities, SKU and descriptions.

Preserve prior test IDs, 56dp touch minimum, light/dark tokens, accessibility text. Never render a zero or currency amount, payable quote or enabled checkout. No new API, state store, backend, native scanner/terminal/scale/printer/PSP/fiscal SDK or financial action. Physical Android keyboard-focus, screen sizes, TalkBack, 200% font, IME overlap, real price/stock/payment tests NOT RUN.

## First actions

1. Add a small presentation-only CashierHandheldDock and optional default-preserving inline-summary composition flag; wire guarded phone-only rendering from PosAppShell. Do not change scope / basket reducer.
2. Add Jest and docs source/QA record, commit a checkpoint, open issue-linked PR.
3. Verify all required **exact-head** JS/TypeScript/Jest/ESLint and source contract GitHub CI SUCCESS before squash. Save final merge SHA or PAUSED_CI in this file/PR discussion; parent #164 and device/LEG gates stay OPEN.

## CHECKPOINT | 2026-11-29 | IN_PROGRESS, code/tests/doc committed before PR

- Implemented `src/features/cashier/CashierHandheldDock.tsx`: one presentation-only **unpriced/disabled** sticky phone status, original count/quantity, amount and disabled payment testIDs, 56dp shared action, light/dark caution, grouped screen-reader label; no financial `onPress` or currency.
- Updated `src/features/cashier/CashierWorkspace.tsx`: optional `showInlineOverview` defaults true, unchanged direct/tablet behavior. Updated `src/app/PosAppShell.tsx`: uses existing `describeCashierScope` authority; renders dock for `route=operations && !tablet` outside ScrollView above phone nav; passes `showInlineOverview={tablet}` to prevent duplicate amount/button, same single `basketHistoryReducer`.
- Tests added `__tests__/CashierHandheldDock.test.tsx`: light/dark, correct original IDs, no money, disabled handler, scoped/unscoped masking, quantity rerender. Existing `__tests__/App.test.tsx` extended to require one visible payment/amount and no cross-route dock, `__tests__/CashierWorkspace.test.tsx` extended for explicit inline opt-out.
- Scope/QA: `docs/design/POS_UX_009_HANDHELD_STICKY_DOCK.md`, appended `PROJECT_STATUS.md` and `IMPLEMENTATION_PLAN.md`. Latest pre-checkpoint source/docs commit `79e30bd9db5f17c1603d086032dc3e0d12b97fe6`.
- GitHub connector source edits only. Local JS/TypeScript/Jest/native, device screenshot, TalkBack/200% text, scanner keyboard-wedge + IME collision, PMS/PSP/fiscal tests **NOT RUN**. Require GitHub **exact current PR HEAD** JS/Jest/TS/ESLint and source contract workflows SUCCESS before merge.
- NEXT 1: open issue-linked PR, review expected source/files and mergeability. NEXT 2: inspect CI on final head, repair actual failures, never merge missing/queued/red. NEXT 3: if both green, squash with expected head guard, post main SHA and leave parent #164, LEG-131 and physical/operator gates open.

## CHECKPOINT | 2026-11-29 | PAUSED_CI after regression correction

- Initial PR #207 HEAD `b915680c9a161b934bd692e42045da3e406dd67b`: source contracts #46239077811 **SUCCESS**, JavaScript #46239077744 **FAILED** in preexisting `PosBasketUndoShell.test.tsx` because the AppShell phone had hidden all of `CashierOverview`, including the expected recently-scanned product `cashier-recent-8690000000012`. Other 41/42 suites and 274/275 tests passed, TypeScript/ESLint already passed. **Do not reuse the older source-contract success for this newer head**.
- Fixed actual behavioral regression: `CashierOverview` now accepts `variant='recent-only'` and preserves the prior authorized/scoped last-product list within Kasa ScrollView while hiding ONLY inline counts/money/button. `CashierWorkspace` optional `inlineSummaryMode='full'` keeps prior tablet and direct consumer defaults. `PosAppShell` uses `inlineSummaryMode={tablet ? 'full' : 'recent-only'}`; one pinned phone `CashierHandheldDock` outside scroll continues to own count and disabled payment/amount.
- Tests repaired/extended: `App.test.tsx` requires scrollable recent group plus exactly one amount/payment ID; `CashierWorkspace.test.tsx` checks recent-only composition; new `CashierOverview.test.tsx` cases verify scoped recent identities and unscoped masking. Original `PosBasketUndoShell.test.tsx` remains unchanged and should now pass.
- Design/status/plan notes corrected to reflect that **only money status is pinned**, while scan/undo feedback remains in scroll. Last implementation/docs commit before this checkpoint: `ad8e4a5334e6f714d4a39adda2ed7f7c29af3bc9`.
- Current PR: https://github.com/kemallaydn/fac-pos-mobile/pull/207. Real Android scanner/keyboard/IME/landscape, TalkBack/200%-font, PMS/PSP/fiscal acceptance **NOT RUN**; no financial flag or backend change.
- NEXT 1: re-fetch exact current PR HEAD and required two GitHub workflow runs after committing this note. NEXT 2: inspect logs/fix if red; no merge before both SUCCESS. NEXT 3: squash guarded by PR head, post final main SHA and keep #164/LEG-131 device acceptance open.
