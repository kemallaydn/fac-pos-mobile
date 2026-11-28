# POS-DS-003 | Safe, accessible service-status notice adoption

Issue [#193](https://github.com/kemallaydn/fac-pos-mobile/issues/193), Design System [stage 1](RETAIL_POS_DESIGN_SYSTEM_PLAN.md). Source-only adaptation of existing `PosNotice`; no network, backend, payment or hardware authority changed.

## Behavior

- `ConnectivityPanel` now renders the same `describeConnectionStage(stage).title/detail` messages in shared `PosNotice` at the existing `backend-ping-result` testID.
- Light/dark use existing semantic `posTheme` tokens. Both accessible label and screen-reader announcement combine title + detail. `accessibilityLiveRegion="polite"` remains unchanged.
- Idle, checking and **process-reachable** ping results use **neutral** status. `process-reachable` means only that anonymous `GET /api/v1/system/ping` returned UP. It never proves logged-in user, safe POS terminal, price, stock or bank/payment readiness.
- Invalid URL, timeout, unreachable and unexpected response use **caution**; these do not claim a declined payment or authorize retry of financial commands.
- The 6000ms ping timeout, original `generation` stale-response guard, session-locked HTTPS address, `backend-base-url-input` and `backend-ping-button` and touch-only request behavior are unchanged.
- `PosNotice` status tone remains presentational only; `connectionStatus.ts` still owns status semantics, and `PosApiClient` still owns HTTPS transport validation.

## Tests and remaining acceptance

| Area | Source evidence / requirement |
| --- | --- |
| All 7 ping stage -> neutral/caution mapping | `__tests__/ConnectivityNotice.test.tsx` |
| Initial result label, light/dark, polite a11y, no false readiness | `__tests__/ConnectivityNotice.test.tsx` |
| Existing input lock and App navigation regression | `__tests__/PosTextField.test.tsx`, `__tests__/App.test.tsx` unchanged |
| TypeScript, ESLint, Jest, read-only HTTP/source-contract CI | GitHub Actions on exact PR head; results recorded after run |
| Actual ping against staging | **NOT RUN** in this docs-only source migration |
| Android TalkBack/200% text contrast and device screenshots | **NOT RUN**, hardware/design QA gate open |
| Payment/PMS/PSP/fiscal or terminal SDK acceptance | Not touched, never inferred from ping |

Issue #193 can be considered only a bounded shared-component adoption; main Design System and market cashier epic #164 remain open, as do all provider/physical-device acceptance tasks.
