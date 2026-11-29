# POS-UX-010 | Keyboard-aware Kasa phone dock | AGENT START

| Field | Verified baseline |
| --- | --- |
| Session | 2026-11-29-pos-ux-010-keyboard-aware-dock-mobile |
| State | IN_PROGRESS |
| Started UTC | 2026-11-29T11:56:49.002Z |
| Repo / branch | kemallaydn/fac-pos-mobile / feat/pos-ux-010-keyboard-aware-kasa-dock |
| Mobile main | 9332ef55abde0c44008c5a38aa53b76bb4ceef72 (#207 source merge, exact-head JS and contracts SUCCESS) |
| Backend main | 12497075e0dc86341c944021bdd1f64444a725fb at prior live check, unchanged by mobile work |
| Issue | https://github.com/kemallaydn/fac-pos-mobile/issues/209 (POS-UX-010), parent market #164, LEG-131 #154, LEG-134 #157 |
| Parallel source PR | #208 POS-DS-006 contrast test, reconciled head 603856c3d71381f62abcbc2d23c0e1579c3f55fe, CI contracts SUCCESS, JS QUEUED at start. No concurrent app/keyboard source overlaps. |
| Read | AGENTS.md, AI_HANDOFF.md, SESSION_STATE.md, agent protocol, current AppShell/phone dock and frozen Home/Small legacy source |

## Objective / boundaries

At AppShell phone Kasa only, install React Native native Keyboard show/hide listeners to temporarily remove the **unpriced, disabled-only** pinned dock while a software keyboard is shown, restoring it when the keyboard hides. Preserve CatalogPanel scanner input and CashierOverview recent-only product list in scroll and exact one basket reducer; do not change tablet. Typed props, event cleanup and dedicated Jest event-simulation tests. Do not claim this handles all device/IME combinations; Android native scanner wedge, Android IME, 360/480dp, TalkBack/200% scaling **NOT RUN**.

No role, auth/store, backend, PMS pricing/stock/VAT, TMS/PSP/fiscal, payment, receipt or terminal changes. User-visible money stays unavailable and checkout disabled.

## NEXT

1. Implement narrow presentational Keyboard-aware dock wrapper and wire only AppShell phone operations route; inspect exact source to preserve old state.
2. Test native show/hide subscriptions and route unmount/no ghost events, scope masking, old Jest, and documentation; checkpoint.
3. Open issue-linked PR, run exact-head JS/TS/Jest and source contracts. Resolve failures, reconcile shared status/plan docs after #208 if it merges, and squash only both SUCCESS. Post final SHA or PAUSED_CI.

## AGENT CHECKPOINT | 2026-11-29T11:58:37.485Z | IN_PROGRESS source implemented, before CI PR

- Independent #208 POS-DS-006 **MERGED** to main squash `83dce12d43e3d61ee98d3e8489676a6c2eff0fed` after exact-head JS #46259623642 and contracts #46259623639 both SUCCESS. #207 POS-UX-009 already merged `9332ef55abde0c44008c5a38aa53b76bb4ceef72`.
- Original source branch based on #207 main, so source was safely replayed to fresh `reconcile/pos-ux-010-after-contrast` branch from updated main. Exact same `CashierKeyboardAwareDock.tsx`, `CashierKeyboardAwareDock.test.tsx` and updated `PosAppShell.tsx` contents verified byte-for-byte; existing PROJECT_STATUS / IMPLEMENTATION_PLAN text including #207 and #208 fully preserved. Diff main..branch exactly 7 intended files, behind=0.
- Implementation: wrapper subscribes to native Android `keyboardDidShow` / `keyboardDidHide`, returns null while software keyboard shown, restores original disabled/unpriced phone dock on hide, removes both event listeners on unmount. AppShell only uses it on phone Kasa route; barcode/undo/tenant scope, tablet and financial code untouched.
- New `__tests__/CashierKeyboardAwareDock.test.tsx` uses event simulation to check show/hide and repeat/cleanup, current scoped quantity, stale store masking and never enabling payment. Source design/QA note `docs/design/POS_UX_010_KEYBOARD_AWARE_DOCK.md`; append-only status/plan notes. Last source/docs commit before checkpoint `cc23fe8827f9336e78197c90992a8df9e0e29bd6`.
- GitHub API only: local React Native/Jest/Android hardware **NOT RUN**, exact-head PR JavaScript/TypeScript/ESLint/Jest and source contracts **NOT YET RUN**. Android 360/480dp software IME/keyboard-wedge/barcode focus/TalkBack/200% font and fiscal/provider tests NOT RUN, actual financial payment disabled.
- NEXT 1: repoint original issue #209 branch with expected old SHA guard, open `Refs #209` PR, verify 7 files and mergeability.
- NEXT 2: inspect exact-head CI run IDs; fix concrete failures and rerun. NEXT 3: squash only after both completed SUCCESS and post main commit; leave parent #154/#157/#164 physical acceptance OPEN.
