# LEG-137 | Accessible large-text navigation | START

| Field | Value |
| --- | --- |
| Agent | ChatGPT through connected GitHub source connector |
| State | STARTED |
| UTC | 2026-11-29T12:53:04.965Z |
| Repo | kemallaydn/fac-pos-mobile |
| Branch | feat/leg-137-large-text-navigation |
| Mobile main at start | 9c9e8b29aae84426ad72e3c78d217d177960f632 (verified; branch created at this SHA) |
| Backend main at start | bd32444b4d0d7fa699ac8655b135a68cc734156d (verified) |
| Open PRs | 0 mobile / 0 backend (verified at start) |
| Issue | https://github.com/kemallaydn/fac-pos-mobile/issues/160 (LEG-137; keep open for physical design-QA) |
| Prior handoff | PR #215 exact-head CI pass and merged main 9c9e8b29 |
| Root mandatory protocol | AGENTS.md -> AI_HANDOFF.md -> SESSION_STATE.md -> docs/agent/SESSION_PROTOCOL.md -> recent merged PR discussion |
| Frozen legacy source | read-only mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Settings/Tablet/index.js |

## Source characterization and narrow target

The frozen legacy tablet Settings page uses hard-coded 75%-width and two 50%-width columns for buttons, an icon-only back affordance, and optionally a manufacturer menu based on POSM; source alone does NOT establish large-text accessibility, dark mode, or real device acceptance. Do not carry those provider SDK/menu/password calls.

Current FAC POS already has two semantic light/dark palettes and 20 WCAG AA contrast regressions in `__tests__/PosPaletteContrast.test.ts`, but the four-tab mobile footer has one horizontal row regardless of fontScale; the tablet sidebar link list is not scrollable in a short viewport. Root screen headings currently lack explicit accessibility header role.

Deliver one bounded source-only patch:
- Respond to RN `useWindowDimensions().fontScale` (not hardcoded font pixels) with 2x2 phone tabs when scale reaches 1.6, retaining 56dp+ touch targets and default 4-column row at regular size. Existing RBAC tabs and selected states unchanged.
- Make tablet sidebar navigation scrollable under its logo so labels/hints can wrap at large font sizes rather than clipping against a short viewport.
- Mark true screen and section heading text with accessibilityRole header, including Fiyat Gör, while preserving exact string/testIDs, route transitions and disabled payment.
- Add Jest React component tests for scale threshold, phone/tablet/dark/light layouts, font scaling, headings and safety; recheck existing App, navigation and contrast tests.
- No new native dependency, backend API, actual POS terminal/menu, permissions, money/checkout changes. Source CI is not physical screen reader certification. Keep LEG #160 OPEN until 360/480/768/1100/1280dp actual Android screenshots, 200% text/TalkBack, scanner and contrast/device tests.

## START baseline and next steps

Current both repos main and open PR count verified via GitHub. Local CLI/Android tests NOT RUN through connector.
1. Implement responsive nav and actual accessibility semantics only; preserve financial isolation.
2. Commit tests and docs, update matrix LEG-137 N->P for source-only.
3. Open `Refs #160` PR and require both completed SUCCESS exact PR HEAD mobile JavaScript/TypeScript/ESLint/Jest and source contracts workflows, plus mergeable before squash.

## CHECKPOINT | 2026-11-29T12:54:32.795Z | IN_PROGRESS, source committed before PR

- Changed `src/app/navigation/PosNavigationMenu.tsx` to wrap >1.6 fontScale phone tabs 2x2 with full scalable Text and min56dp touch; RN `fontScale` supplied by `PosAppShell.tsx`.
- Tablet sidebar links moved to a bounded `ScrollView` under logo, screen headings in AppShell and Fiyat Gör now have explicit `accessibilityRole=header`; RBAC/route testIDs and payments unchanged.
- New `__tests__/Leg137LargeTextNavigation.test.tsx` tests light/dark × 1/1.59/1.6/2/NaN phone, 200% tablet, scoped role hiding and nav actions; existing App Jest adds semantic header expectations.
- `docs/design/LEG_137_LARGE_TEXT_NAVIGATION.md`, matrix N->P source only, append-only PROJECT_STATUS and IMPLEMENTATION_PLAN committed. Last feature/docs commit `3270980dd0327d838a769b74ecbb03ae4f17745c`.
- Tests local Jest/TS/ESLint/Android NOT RUN through connected GitHub connector; require exact current PR HEAD both JS and source contract workflows SUCCESS, plus no merge conflict. Physical Android 200% font/TalkBack, screenshots, short-height scroll and staging NOT RUN.
- NEXT: create PR (Refs #160), inspect changed paths and CI, fix code/tests on same branch if red; keep #160 OPEN.
