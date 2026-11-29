# LEG-144 | Read-only device diagnostics and support | START

| Field | Verified baseline |
| --- | --- |
| Agent | ChatGPT connected GitHub API |
| State | STARTED |
| Started UTC | 2026-11-29T12:11:39.322Z |
| Repo / branch | kemallaydn/fac-pos-mobile / feat/leg-144-readonly-device-diagnostics |
| Mobile main | be3772e18bfff5b2b316f8c0e92bc48fef0dd6ee (compare with main IDENTICAL) |
| Backend main | 12497075e0dc86341c944021bdd1f64444a725fb (compare with main IDENTICAL), no backend work |
| Open PRs before start | 0 mobile / 0 backend |
| Existing issue | https://github.com/kemallaydn/fac-pos-mobile/issues/163 (LEG-144, remains OPEN for device/provider acceptance) |
| Legacy reference | read-only mobile-sales-new @ 6e58d67e28e2383cfb5152a43b7ae5d874d92718 src/screens/Settings/Tablet/index.js |
| Current source | PosAppShell.tsx Settings branch, ConnectivityPanel, posTheme, App.test.tsx |
| Required agent route | AGENTS.md -> AI_HANDOFF.md -> SESSION_STATE.md -> docs/agent/SESSION_PROTOCOL.md -> newest session / PR/issue -> live GitHub |

## Verified legacy boundary

The frozen tablet Settings screen renders Profilo Settings, Other Settings behind a password modal, plus conditional PAYCORE/PAX native vendor internal menus calling SoftPosModule.startMenu / TechPosBridge.StartMenu. The new app does NOT have certified vendor modules or verified merchant settings permissions. **Do not copy those legacy native menus, real POS command calls or privileged local data.**

## Objective and guardrails

Replace current generic Settings "Cihaz yetenekleri" static warning with a pure **read-only device diagnostics/support panel**. Display only *actually measurable runtime* OS/version, current viewport width/height and font scale. Disclose unverified external scanner/printer/scale/terminal and actual-money status as NOT VERIFIED / DISABLED, not "connected", "failed" or "approved". The existing ConnectivityPanel alone owns HTTPS host/ping; don't duplicate or reveal baseUrl, auth tokens, merchant IDs, serial number, MAC, IP or vendor credentials.

Use semantic light/dark tokens, accessible text and stable testIDs. No new package or SDK, no native device call beyond React Native public Platform/useWindowDimensions. No payment, fiscal, vendor menu, cash drawer or refund operation. Scoped session and basket remain untouched.

## First actions

1. Add pure DeviceSupportPanel in features/device and wire only Settings into PosAppShell, keep existing connectivity/auth settings.
2. Unit/Jest tests: actual Platform/viewport/scale, light/dark semantic tokens, no secrets/PII/unsupported statuses, App Settings route and no financial actions, invalid physical dimensions fail closed; add docs/status/checkpoint.
3. Open `Refs #163` source-only PR, inspect changed files and exact-head JS/TypeScript/Jest/ESLint + source contracts. Squash ONLY both required green and mergeable, add final main SHA to PR; keep LEG-144 / device certification issue OPEN.
