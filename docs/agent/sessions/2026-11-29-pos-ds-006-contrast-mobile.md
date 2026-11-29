# POS-DS-006 | Retail POS palette contrast source guard | START

| Field | Current baseline |
| --- | --- |
| Session | 2026-11-29-pos-ds-006-contrast-mobile |
| State | PAUSED_CI |
| Agent | ChatGPT GitHub connector |
| Local date | 2026-11-29 Europe/Istanbul |
| Repo / branch | kemallaydn/fac-pos-mobile / `test/pos-ds-006-aa-token-contrast` |
| Mobile main | `62336046b3d17895678d46b6a9466bfba83227d5`, checked identical against main before separate PR #207 |
| Backend main | `12497075e0dc86341c944021bdd1f64444a725fb`, unchanged |
| Parent acceptance | https://github.com/kemallaydn/fac-pos-mobile/issues/160 (LEG-137, tablet/phone/dark mode, remains open for hardware QA) |
| Parallel independent PR | #207 POS-UX-009 pinned handheld dock; modifies AppShell/CashierOverview and docs, not palette source |
| GitHub open PR state at start | Mobile #207, backend 0 |

## Task and limit

Add source Jest regression checks for the **existing** semantic text/background color token pairings in `src/design-system/posTheme.ts` (light and dark), verifying WCAG contrast ratio >= 4.5:1 at normal text sizes. Cover ink/muted/selected/accent/caution and readable primary/secondary text. Do **not** modify palette without a failing evidence-backed pair, do not infer real accessible device approval from source tests.

Legacy LEG-137 source target and cross-device UX are still operator acceptance. A passing token test cannot prove rendered font size, actual device display, Android text scaling, TalkBack reading order, 56dp hardware targets or sufficient contrast with overlays and disabled controls. No backend, payment, code authority, React screen states, package/native SDK, image or provider changes. Keep parent LEG #160 and market UX #164 OPEN.

## First next actions

1. Add `__tests__/PosPaletteContrast.test.ts` and explicit source ratios/docs; leave display tokens unchanged if proven above threshold.
2. Append source/status and durable checkpoint, open `Refs #160` PR on this branch.
3. Verify exact-head mobile JS/Jest/TypeScript and source contracts before merge. If concurrent #207 merges and shared docs conflict, reconcile preserving both milestones, retest new head. Hardware/staging NOT RUN.

## CHECKPOINT | 2026-11-29 | IN_PROGRESS source/test committed, PR pending

- New `__tests__/PosPaletteContrast.test.ts` checks 10 exact semantic foreground/background pairs per light/dark theme (20 in total) with sRGB 2.4 gamma and WCAG AA normal-text 4.5:1 ratio. Includes fail-closed malformed/alpha hex checks and unchanged >=56dp touch token. No runtime token, TypeScript app, backend, financial, provider or native SDK change.
- Documentation: `docs/design/POS_DS_006_PALETTE_AA_CONTRAST.md` and append-only `PROJECT_STATUS.md`/`IMPLEMENTATION_PLAN.md`. Latest source/docs commit `8d3e0c93ab9928a6be5f9501c2fc0b08590060d2`.
- Concurrent phone dock PR #207 source head `9c3aa8de6fcc0650823561faef00de6c8b1c64bb` had exact-head JS #46239313013 PENDING and contracts #46239313030 QUEUED at last check; source from earlier #207 head had a regresssion corrected with `recent-only`. Two branches share only appended root status/plan docs, not runtime source.
- Test execution locally NOT RUN (GitHub content connector). Exact-head POS Mobile JS/TypeScript/Jest/ESLint and source contracts required. The preflight pure math check found all 20 theme pairs above 4.5, but **the new Jest run has NOT yet completed**. No Android TalkBack/200% font/contrast screenshots or physical device accepted.
- NEXT: (1) open PR `Refs #160` and check changed files, (2) verify exact-head workflows and resolve any failure, (3) if #207 merges first, reconcile appending both status sections onto current main before green CI/squash. Keep LEG #160 and market #164 OPEN.

## PAUSE / CI RESUME CHECKPOINT | 2026-11-29

- Source/test and doc changes are committed, PR https://github.com/kemallaydn/fac-pos-mobile/pull/208 opened with **only five intended files**: `PosPaletteContrast.test.ts`, this session note, `POS_DS_006_PALETTE_AA_CONTRAST.md`, appended `PROJECT_STATUS.md` and `IMPLEMENTATION_PLAN.md`.
- Previous PR #208 head `029014033fea89b46390928c7b25bbeae3acfedd`: source contracts #46239469683 QUEUED, JavaScript #46239469696 QUEUED at last observation. **Neither is a PASS.** This new checkpoint commit changes the PR head; verify both checks against the latest actual SHA after the push, never reuse previous run results.
- Concurrent #207 handset dock head `9c3aa8de6fcc0650823561faef00de6c8b1c64bb` had JS #46239313013 PENDING and source contracts #46239313030 QUEUED at last check. App and token test branches have no overlapping source files, but shared appended root status/plan will need careful reconciliation if #207 merges first.
- Local tests and physical device font scaling, TalkBack, Android screenshot/high-contrast settings NOT RUN. No body/text/background palette changed and no payment/provider/native SDK operations are activated. Source AA token checks are not hardware/WCAG certification.
- NEXT: fetch live PR #208 head/CI; if #207 merged, replay the exact five files atop new main and preserve both status/plan sections, then run exact-head CI again. Only squash after all required checks SUCCESS, record final main SHA and leave LEG #160/#164 physical gates OPEN.

## RECONCILIATION CHECKPOINT | 2026-11-29T11:55:20.315Z | PAUSED_CI AFTER SOURCE REPLAY

- Parallel [mobile PR #207](https://github.com/kemallaydn/fac-pos-mobile/pull/207) was **MERGED** after exact-head Javascript #46239313013 SUCCESS and contracts #46239313030 SUCCESS, main squash `9332ef55abde0c44008c5a38aa53b76bb4ceef72`.
- The old #208 head `2b1b8178bc87e96b5d6ce85b6880f2ce8da73bb3` had both JS #46239533001 and source contracts #46239532967 completed SUCCESS, but became unmergeable because shared root PROJECT_STATUS / IMPLEMENTATION_PLAN changed. Old green runs **cannot** certify this reconciled head.
- Replayed all five intended source/test/docs paths from #208 onto current `main` in `reconcile/pos-ds-006-after-handheld`. Verified Jest test and source contract doc **byte-for-byte same**, both root docs preserve all previous main content including POS-UX-009 then append POS-DS-006. GitHub compare: exactly five intended files, behind main=0. No runtime, provider, payment or palette modification.
- NEXT: update original #208 branch via expected old SHA guard to this new reconciled head; verify new exact-head JS/Jest/TypeScript and contracts workflows, merge on both green and post exact main SHA. LEG-137 #160 and market #164 remain open for Android TalkBack/200%-font and real device QA; no operator evidence yet.
