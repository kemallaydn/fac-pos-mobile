# POS-UX-065 | Native device support share lifecycle and stale-disabled callback fence

Date: 2026-12-03 Europe/Istanbul | State: STARTED
Repo: kemallaydn/fac-pos-mobile | Branch: fix/pos-ux-065-device-share-lifecycle-guard | baseline main f9a1a0e4730ed259b5d2ddac8c1e4c990ac0ae4b
Baseline mobile main exact-head JS #46982245147 SUCCESS and Source Contracts #46982245113 SUCCESS, open mobile/backend PR 0, backend main b177407a34a96a1dee88294677714865698de57e CI SUCCESS.
Related mobile [LEG-144 #163](https://github.com/kemallaydn/fac-pos-mobile/issues/163) PARTIAL, physical device acceptance pending. Read-only DeviceDiagnosticsPanel already opens system Share on explicit operator action for sanitized public OS/viewport/font-scale summary; it never proves physical peripheral readiness.

Source bug: `onPress` closure captured while Share button disabled (busy) calls `shareSummary()` after first sheet resolves, because internal sharing ref is no longer true; stale native disabled callback can unexpectedly open second share dialog. Also effect cleanup only sets `mounted.current=false`; React StrictMode mount-effect setup/cleanup replay can permanently mark live component unmounted if setup does not reset it.
Deliver small safe patch: bind busy state in press closure to reject stale disabled callback; make effect lifecycle symmetric (mounted true on setup, false on cleanup), while existing sync sharing ref still prevents double tap. Ensure no unmount old callback, generic native failure without leaking error details, no secret logs. Add light/dark + StrictMode React renderer tests. No physical device/Share sheet acceptance, SDK, payment, request, price, stock, bank, fiscal.
Source-only exact-head TS/ESLint/Jest and Source Contracts required before SHA-locked squash; no local RN/native run. Keep LEG-144 #163 OPEN.

## IN_PROGRESS | source and test checkpoint

`DeviceDiagnosticsPanel`: symmetric mounted effect (StrictMode safe) and disabled-closure `!busy` gate before invoking Share. `DeviceDiagnosticsPanel.test.tsx`: previously captured disabled handler tested after share resolved; fresh enabled share allowed; post-unmount stale callbacks forbidden; light/dark StrictMode tests ensure no automatic share and only sanitized payload after explicit action. Status and plan updated. Local RN/Jest NOT RUN. CI exact-head pending.
