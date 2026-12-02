# POS-UX-063 | Settings read-only ping safe diagnostic support code

State: STARTED | 2026-12-03 Europe/Istanbul
Repo: kemallaydn/fac-pos-mobile | Branch: fix/pos-ux-063-settings-ping-support-code
Exact baseline mobile main 3dc58e88b389d325feeb6d9de956500698b21edf; backend main b177407a34a96a1dee88294677714865698de57e.
At start: mobile/backend open PR count 0; mobile main JS run #46979787216 SUCCESS and Source Contracts run #46979787256 SUCCESS; backend main #46974415390 SUCCESS.
Related: mobile [LEG-139 #161](https://github.com/kemallaydn/fac-pos-mobile/issues/161) PARTIAL, backend [LEG-143 #146](https://github.com/kemallaydn/fac-pos-backend/issues/146) PARTIAL. PR #340 already safely decodes backend-issued UUIDv4 X-Request-Id on PosApiFailure and shows it for Kasa anonymous failed pings.
Source observation: Settings ConnectivityPanel manually sends anonymous GET ping but status stores only {scope,stage}, so operators outside Kasa cannot see server support ID. Existing scope identity protects origin A->B->A, locked and stale responses. A native callback captured when the ping button is disabled can be invoked after ping completes because the current Pressable handler does not validate captured disabled state.
Goal: scope sanitized failure diagnosticRequestId to the *exact* Settings PingScope, display only on failed ping, clear on checking/success/url change/lock change/unmount. Invalidate native callback captured disabled. Keep no background polling, no new endpoint/no body and no financial retry, no external auth/correlation claims. Regression tests in light/dark, A->B->A and disabled old press.
No local JS, Android/TalkBack/ISP/staging/provider/PSP/fiscal test at START; exact-head mobile JS TS/ESLint/Jest & Source Contracts success before SHA-locked merge. Device and external approval issues remain OPEN.

## IN_PROGRESS | source checkpoint
Files: ConnectivityPanel.tsx (current PingScope guarded optional diagnosticRequestId display and retained disabled handler gate), ConnectivityStalePingCallbacks.test.tsx (light/dark error/success, old disabled press, A->B->A different ID, old delayed error), POS_UX_046_SETTINGS_PING_SCOPE.md and project status/plan. No local run, exact-head CI pending; anonymous GET only, no authority/payment/device changes.
