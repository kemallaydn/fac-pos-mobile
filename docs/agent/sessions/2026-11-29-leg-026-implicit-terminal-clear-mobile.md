# LEG-026 | Prevent silent local basket disposal on terminal reload/switch | START

| Field | Verified |
| --- | --- |
| Agent/tool | ChatGPT via connected GitHub source API |
| State | STARTED |
| UTC | 2026-11-29T13:50:31.824Z |
| Mobile repo/branch/main | kemallaydn/fac-pos-mobile / fix/leg-026-implicit-terminal-clear-guard / 8ad773032daef7e125a98bf5623ed9c6994b9cf6 |
| Backend main | 2fdae10f77fd6eab67859255a729ce3dda98cdb6 |
| Open PRs | Mobile 0 after LEG-007 #221 merged (342/342); backend #172 open, new exact HEAD 570950cfa221f9e174ca3b0afdbe78d661bfda96 |
| Backend CI | PR #172 FAC POS Backend Verify run 46268472420 QUEUED behind main push #46268123046 |
| Issue | https://github.com/kemallaydn/fac-pos-mobile/issues/90, LEG-026 stays OPEN |
| Frozen read-only source | mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/CancelButton.js |
| Entry | AGENTS.md -> AI_HANDOFF.md -> SESSION_STATE.md -> docs/agent/SESSION_PROTOCOL.md -> live code and CI |

## Source evidence and narrow gap

- Frozen legacy `CancelButton.js` checks nonempty basket and whether any payment occurred, then `checkPermission(PERMISSION_CANCEL_DOCUMENT)` and yes/no `Alert.alert` before `sendTransactionLog(1)`, clearing cart/logs and refund release in some paths. It is a financial document cancel workflow, not safe to blindly carry over. Do not import any native handler, provider connection, finance release or role bypass.
- Current Mobile `CatalogPanel` already has a **two-step explicit** `basket-clear` button (first press confirmation, second onClear) with cancel, and a fingerprint to reject stale confirmation. That UX already exists and must not be duplicated or broken; however canonical LEG-026 is marked N because the full financial authorization/device/fiscal policy is NOT met.
- **Detected small UX safety gap**: `loadTerminals()` calls `onClear()` implicitly after requesting an eligible terminal list, and `chooseTerminal()` calls `onClear()` if selected terminal changed. Both can clear a nonempty, unpriced **local identity basket** without the explicit two-step confirmation. Risk: accidental loss of barcode identity work while the user intends only to inspect/select terminals.

## Scoped change

- In `CatalogPanel`, when `linesRef.current.length > 0`, block elective terminal refresh/reselection before any API or destructive onClear, with clear text: save to authorized draft or explicitly clear via existing two-step button. Do not display or send payment values.
- Preserve immediate `PosAppShell` local basket reset for logout, expiry, foreign/invalid store, origin change, and required security scope revocation. No cross-terminal identity adoption or automatic retention.
- Existing explicit two-step `basket-clear`, undo/restore rules, server API authorization, quickScan permissions and identity-only draft semantics unchanged. With empty basket, terminal load and selection still work.
- New source-only Jest tests for loaded vs nonempty, no silent onClear, no terminal load network on denial, explicit cancel vs confirmed clearing, authorized terminal selection after empty, two-terminal switch blocked with nonempty and allow after explicit clear, fail-closed scope. React Native light/dark, 56dp existing controls.
- Docs and canonical matrix LEG-026 N→P ONLY local identity UX, not full financial cancellation. Keep issue #90 OPEN for reviewed cancellation authority, real authenticated PSP/TMS/fiscal, refund/release, physical device/staging approval.
- Require both exact current Mobile PR HEAD JavaScript/TS/Jest/ESLint and Source Contracts workflow SUCCESS + mergeable before squash. Local Node/Android real tests NOT RUN via source API.

## NEXT
1. Commit this START checkpoint now.
2. Add narrow guard + tests, docs/matrix and open Refs #90 PR.
3. Fix red checks and only merge on both exact-head green; backend #172 CI independent.
