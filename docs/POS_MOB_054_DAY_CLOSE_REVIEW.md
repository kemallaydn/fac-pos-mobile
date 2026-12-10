# POS-MOB-054 — read-only day-close review

## Delivered behavior

The existing daily sales/refund panel now adds **Gün sonu kontrol listesi** after an explicit successful report load. It preserves the original report and exact Turkish amount formatting, while bringing exceptions and the device's local recovery state into one review section.

The checklist has no close, settlement, payment, refund, print, journal-clearance or retry action. Even zero report exceptions plus an EMPTY local journal never grant closing authority. The existing backend has no admitted day-close endpoint; this change does not invent one or introduce fiscal/tax policy.

## Exact source and report meaning

Authoritative backend source is pinned to `f8b7175b9b76a3beba8c38b870289180890c71c6`:

- [DAY_SALES_REFUND_REPORT_API_V1.md](https://github.com/kemallaydn/fac-pos-backend/blob/f8b7175b9b76a3beba8c38b870289180890c71c6/docs/DAY_SALES_REFUND_REPORT_API_V1.md): existing bearer-authenticated `GET /api/v1/reports/day-sales-with-refunds`, one sales/refund snapshot and exact currency/scale pairing.
- [DAY_REFUND_SUMMARY_V1.md](https://github.com/kemallaydn/fac-pos-backend/blob/f8b7175b9b76a3beba8c38b870289180890c71c6/docs/DAY_REFUND_SUMMARY_V1.md): original reservation-day cohort, unknown refunds not deducted, excluded sale/refund amounts separate.
- [DaySalesSummary.java](https://github.com/kemallaydn/fac-pos-backend/blob/f8b7175b9b76a3beba8c38b870289180890c71c6/src/main/java/com/fac/pos/reporting/model/DaySalesSummary.java): independent pending, reconciliation and unresolved-request categories.

The report describes the selected original reservation day in Istanbul at the displayed snapshot time. It is not a payment-date cash drawer, refund-date turnover, fiscal daily closure or bank settlement. Refund review counts can reflect historical review requirements even when a current request is no longer UNKNOWN.

## Checklist projection

`dayCloseAssessment.ts` accepts the existing runtime-validated `DaySalesRefundReport`. It rechecks exact data descriptors, dense bounded arrays, canonical Java-long decimal amounts, bounded counts and one-to-one currency/scale pairing. The production API client remains responsible for authenticated scope, calendar-window, snapshot and monetary conservation validation.

The model owns frozen exception records and retains the unbound reservation count as a decimal string. It never converts money through `Number`, combines currencies or adds overlapping exception counts. Each currency/scale group exposes only nonzero fields:

| Category | Report fields |
|---|---|
| Pending and reconciliation sales | `pendingCount`, `reconciliationCount` |
| Confirmed amounts outside completed sales | `pendingConfirmedMinor`, `reconciliationConfirmedMinor` |
| Unresolved sale requests | `unresolvedRequestedMinor` |
| Unresolved refund requests and review | `unresolvedRefundRequestedMinor`, `refundReviewSaleCount` |
| Refunds outside completed totals | `excludedConfirmedRefundMinor`, `excludedUnresolvedRefundMinor`, `excludedReviewSaleCount` |

Every model result carries `closingAllowed: false` and `financialAuthority: NONE`. Empty currencies, zero exceptions and native EMPTY are observations only.

## Local recovery and lifecycle

Only after a successful current report result does the panel call the existing read-only `readSaleRecovery()` adapter. That summary is **device-wide** and is explicitly labelled as broader than the selected store/day. It does not expose or associate transaction identities with the report.

| Local state | Meaning in this panel |
|---|---|
| CHECKING | A separate local read is pending; the loaded report and manual reload remain usable. |
| EMPTY | No pending local sale record was observed; no closing or bank/fiscal proof. |
| BLOCKED | An unresolved device sale record needs authorized reconciliation review. |
| UNAVAILABLE | The result could not be established. A missing module, exception, malformed result or five-second timeout never becomes EMPTY. |

The local timer is independent from the report-loading lock. Its late result cannot replace a timeout, a newer request or an invalidated screen. Date, origin, merchant/store, session/token/actor/context, background and unmount invalidate in-flight work. Every dispatch and completion requires exact `AppState.currentState === 'active'`; null/unknown/inactive states are not accepted as foreground. Render-time identity checks also mask stale report data before invalidation effects run.

No HTTP/native read is started by mounting this panel or returning to foreground. OWNER, MANAGER and assigned AUDITOR retain the existing report visibility rules; CASHIER cannot render or trigger the panel. Session expiry continues to use the application's existing expiry timer plus permission checks at request/result boundaries.

## Validation

- **26/26 focused Jest tests PASS** across the existing report panel and new checklist suite: manual load, no added mutation control, separate currency display, unavailable/rejected/malformed native state, zero-exception limits, bounded native timeout, late HTTP/native response invalidation, role loss and exact foreground checks.
- **6/6 new pure projection tests PASS**, plus the five existing report-client contract tests: exact values above `Number.MAX_SAFE_INTEGER`, int64 bounds, missing/duplicate/scale-changed groups, accessor/sparse rejection, frozen copies and no closing authority.
- Full local snapshot verification: **163/163 Jest tests across 26 suites** and **153/153 source tests PASS**. Later stacked changes have their own exact-head CI evidence.
- TypeScript and changed-code/test ESLint pass locally.

Sample report data is explicitly labelled SAMPLE and uses the existing backend contract. No real operator, merchant or payment data is included. Exact-head Actions, native UI/device acceptance and enabled authenticated staging remain separate evidence; no production fiscal or provider operation is enabled.

## 2026-12-10 | Manual read action admission

Both standard and cash-detail report buttons require their rendered scope, date, foreground and generation to remain current, in addition to the existing pending-read and response checks. An accepted action consumes that generation synchronously. A callback captured from a disabled/busy render or from a prior date/session/foreground epoch cannot start a GET or clear newer verified report rows. Explicit fresh actions can still load and retry, including the initially empty screen. Three targeted Jest regressions authored; exact-head JS/source CI pending. No API, monetary calculation, fiscal closing, settlement or native journal mutation changes.
