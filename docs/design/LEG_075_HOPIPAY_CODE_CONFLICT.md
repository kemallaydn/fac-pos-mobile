# LEG-075 | HopiPay legacy UI type 11/13 conflict: source goldens, no financial routing

**Linked issue:** [Mobile LEG-075 #115](https://github.com/kemallaydn/fac-pos-mobile/issues/115). **Partial source characterization only (P)**. An unresolved code mismatch is not a working payment gateway. Issue remains OPEN.

## Observed pinned legacy code (read-only)

Source: `kemallaydn/mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/utils.js`. Source line numbers are from that immutable commit, not a current/provider-signed contract.

| Path | Original line | Source behavior, directly observed |
| --- | ---: | --- |
| `paymentTypes.spentHopiPay.type` | 225–228 | **13**, displays HopiPay payment type in the legacy list |
| `checkInput` switch | 798–801 | **11** invokes `show(35)`, a legacy HopiPay modal branch; **no case 13 in this switch** |
| `addPayment` | 872–875 | **13** dispatches `addPaymentHopiPay(jsonRes)` to the historical reducer |
| `handleHopiPayment` | 1498–1530 | defaults **13**, references legacy `startPaymentX`/provider ID 26 |
| `paymentTypes.spentHopi.type` | 220–223 | **10** is distinct Hopi *points* and should not be silently equated with HopiPay |
| `checkInput` fallback | approx. 595–635 | code lookup `find(paymentTypes, ...)` missing a value defaults `createMoneyBack=true`. Unknown values are **not** an approved cash-change policy. |

**Evidence conclusion:** This file does **not** provide a single consistent type across UI selection, modal dispatch and transaction recording. The map/record/provider use 13, the `checkInput` branch uses 11, and separate dynamic `getRealType`/merchant settings further prevent inferring a globally authoritative route. Nothing in these observations proves that 11 and 13 are aliases, or that the provider would accept either code. Do not rewrite one to the other just to make the UI appear operational. Do not copy or execute any legacy vendor SDK, `startPaymentX`, card/pan/token/OTP, native modal or amount conversion.

## Source-only safe model / test fixture (PROPOSED)

- `src/features/legacy/legacyHopiPayCodeEvidence.ts`: immutable, pinned facts for the **four direct paths** and distinct Hopi points 10; `inspectLegacyHopiPayCode(value)` returns `CONFLICT_BLOCKED` for either numeric 11 or 13, `OTHER_UNVERIFIED_CODE` for any other nonnegative safe integer, and `INVALID_CODE` for null, strings, NaN, fractional, negative or untrusted values. **Every result has `providerApproved:false`, `paymentAllowed:false`.**
- This classifier is **dormant** and read-only. It is not used by any screen, API client, pricing/checkout or provider adapter. It cannot itself approve payments, retries, reconciliation, fiscal receipts or even a fallback to cash. A future on-device or backend integration must independently verify a signed provider contract and per-tenant permission.
- `__tests__/Leg075HopiPayCodeConflict.test.ts`: observed 13/11/13/13 and Hopi points 10, explicit non-equality; conflict rejection for 11 and 13, no alias mapping; no numeric-string coercion; no runtime approval for any other UI code. No network calls, database, native modules, provider SDK, routing or financial event in these tests.

## Acceptance and issue boundary

Matrix LEG-075 **N→P means historical code ambiguity is documented and a dormant fail-closed source model has tests**. It does *not* mean functionality implemented, credentialed/acquirer-approved, PSP/TMS/fiscal certified or Android real-device tested.

Pending: sanitized provider integration specifications, authorized POS merchant/store/terminal and role scope, signed provider receipts & status semantics, fiscal and reversal rules, mapping between config code, UI type, reducer `type` and native/QR entry, idempotency/UNKNOWN reconciliation, provider/HopiPay sandbox E2E and independent security/legal review. Keep issue #115 OPEN, and do not enable any payment flag.

**CI merge gate:** exact current mobile PR HEAD both `POS Mobile JavaScript baseline verification` (TS/ESLint/Jest/isolated HTTPS) and `POS Mobile source contracts` completed SUCCESS, mergeable PR. No local Android/Node/PSP tests were executed through connected GitHub source-only tools. Backend LEG-145 PR #172 is an independent verification gate and is not borrowed.
