# POS-MOB-051 — device adapter boundaries and legacy characterization

## Delivered boundary

`src/integrations/devices/deviceAdapters.ts` isolates TechPos, Profilo and SoftPos behind separate payment-status inquiry, receipt-status inquiry and print ports. The shipped implementations return **UNAVAILABLE**. Their immutable capability descriptors have no enable switch; a boolean, UUID, native module name or successful-looking response cannot install a provider. The boundary has no charge, refund, cancel, retry or reprint dispatcher and makes no network/native calls.

`src/integrations/legacy/legacyDeviceObservation.ts` characterizes minimal, sanitized legacy status projections. Every result contains `financialAuthority: NONE`, `disposition: HOLD` and `retryAllowed: false`. `SUCCESS_PATTERN` describes the historical code path, not a verified capture, sale posting, fiscal receipt or settlement. `REJECTED_PATTERN` describes a recognized legacy field, not authorization to charge again. Raw payloads, IDs, card/receipt data and error text are never returned or persisted by the characterizer.

Only explicitly documented projection fields are accepted; unsupported fields, inherited fields, getters, bridge sentinel values, strings posing as booleans and malformed shapes fail closed. These projection schemas are migration fixtures, **not approved full vendor DTOs**. A future vendor implementation must establish the complete authenticated response contract before supplying projections. It cannot discard unknown conflicting fields just to manufacture an accepted projection.

## Source-backed mappings

Legacy source is read-only `kemallaydn/mobile-sales-new` at **6e58d67e28e2383cfb5152a43b7ae5d874d92718**. Backend source is `kemallaydn/fac-pos-backend` at **f8b7175b9b76a3beba8c38b870289180890c71c6**.

| Protocol | Observed source convention | New characterization and limits |
|---|---|---|
| Payment start | `responseHeader.responseStatus.successful` in [PosPayApi.js](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/network/PosPayApi.js), `startPayment` | Literal true is ACKNOWLEDGED, not captured. Literal false is only REJECTED_PATTERN; no retry authority. |
| Payment status | `processStatus` SUCCESSFUL / FAILED in `getPaymentStatus`; PENDING is explicitly mapped by backend [LegacyStatusInterpreter](https://github.com/kemallaydn/fac-pos-backend/blob/f8b7175b9b76a3beba8c38b870289180890c71c6/src/main/java/com/fac/pos/integration/legacy/LegacyStatusInterpreter.java) | SUCCESS_PATTERN / REJECTED_PATTERN / PENDING_PATTERN, all unverified and HOLD. PROCESSING and unknown values remain UNKNOWN. A contradictory failure envelope is UNKNOWN. The legacy recursive status-poll loop is not copied. |
| TMS | [Logging.js](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/network/Logging.js), transaction-log response normalization | Only TMS_0000 and TMS-0000 are recognized success patterns, matching backend. TMS_0001 and literal `null` stay UNKNOWN. The legacy synthesis of success from Turkish description text is deliberately not reproduced. |
| TechPos sale | [Payment/utils.js](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/utils.js), PAX sale branch accepts respcode 00 / Y1 / Y3 | These are historical patterns only, with an exact expected-versus-observed amount comparison. Other bank codes are not assumed to be declines. [TechPosBridge.java](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/android/app/src/main/java/com/mobilesales/TechPosBridge.java) can resolve integer 1 when RESULT_OK has no data; that is UNKNOWN. |
| Profilo sale | `Payment/utils.js` has a dormant `if (false)` branch checking resultCode 0 and isPaymentDone. [ProfiloImplCode.java](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/android/app/src/main/java/tr/com/pos/common/protocolcode/profilo/ProfiloImplCode.java), `endSell`, sets resultCode from message response, paymentDone separately and amount from AuthorizedAmount | A success pattern requires literal completion, numeric zero and exact amount. A conflicting non-00 bank field is UNKNOWN. Timeout/resultCode 500 is UNKNOWN, never a definitive decline. The dormant branch is not evidence of deployed or certified support. |
| SoftPos sale | `Payment/utils.js` checks transactionStatus and multiplies posDetailedInfo.amount by 100. [MessengerService.java](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/android/app/src/main/java/com/mobilesales/SoftPos/MessengerService.java) deserializes androidPosResponse and relays it to the callback | Only literal true plus a canonical two-decimal string matching the expected minor amount yields an unverified success pattern. Conversion uses integer arithmetic. False, contradictory respCode/errorCode, malformed amount or partial amount is UNKNOWN. Messenger delivery alone is not authenticated provider evidence. |

Backend [LegacyStatusInterpreterTest](https://github.com/kemallaydn/fac-pos-backend/blob/f8b7175b9b76a3beba8c38b870289180890c71c6/src/test/java/com/fac/pos/integration/legacy/LegacyStatusInterpreterTest.java) supplies the status-envelope regression baseline. Backend [ProviderStatusAttestation](https://github.com/kemallaydn/fac-pos-backend/blob/f8b7175b9b76a3beba8c38b870289180890c71c6/src/main/java/com/fac/pos/synchronization/port/ProviderStatusAttestation.java) requires authenticated provenance/signature, issuer, immutable reference binding, status and observation time; it explicitly does not trust mobile claims and has no registered real implementation. The mobile characterizer cannot satisfy that trust boundary.

## Amount and uncertainty invariants

The legacy PAX/Profilo payment code can replace an unequal returned amount with the basket total. This layer never mutates the response or repairs an amount mismatch. Partial, excessive, missing, negative, unsafe-integer or malformed amount data stays UNKNOWN. Known native success patterns require an explicit expected amount; that comparison is not proof of currency, quote authorization, transaction identity or provider authenticity.

SoftPos's observed major-unit conversion is characterized with strict hundredths; no currency exponent is inferred and no floating-point arithmetic is used. Other currencies/amount encodings require their own approved contract. Timeout/disconnect/unavailable outcomes stay UNKNOWN even if the caller attaches a success-looking body. Unknown status is an investigation/reconciliation condition, never a retry instruction.

## What is required for a real device adapter

1. Approved vendor SDK package, exact version, redistribution license and supported hardware/firmware list. No legacy AAR/JAR/SO, signing key, bank key or activation secret is copied.
2. Verified Android API/ABI, RN 0.88/new-architecture lifecycle and threading compatibility, with reproducible native builds.
3. Authenticated callback/service provenance and an immutable origin/actor/merchant/store/terminal/transaction reference binding. Android activity completion, a serial number or local UUID is insufficient.
4. A complete status contract including finality, unknown/timeout, cancellation windows, partial approval, amount unit/currency, duplicate response, late callback and status inquiry semantics. Receipt status and print acknowledgement require separate contracts.
5. A durable operation/recovery protocol with process-kill/restart acceptance on supported hardware; explicit checks for paper exhaustion, lost print acknowledgement, connectivity loss and duplicate callbacks. No automatic charge/refund/reprint retry may be introduced by a generic transport wrapper.

No runtime provider capability is enabled by this PR. These blockers are external integration inputs, not simulated successful implementations.

## Validation

`tests/fixtures/legacy-device-status.sample.json` contains 33 **SAMPLE** projections, authored without production data. `tests/legacy-device-observation.test.mjs` runs those fixtures plus malformed/sensitive/conflicting shapes, amount boundaries, exact decimal conversion, read-only input preservation and immutable UNAVAILABLE capability tests.

```sh
node --experimental-strip-types --test tests/legacy-device-observation.test.mjs
npx tsc --noEmit
```

Local verification: focused Node 38/38, full source-contract suite 175/175, TypeScript and changed-code ESLint PASS. The existing source-contract Actions workflow automatically includes the new `*.test.mjs` file. Exact-head CI, native/vendor build compatibility and physical device certification must be recorded independently; they are not claimed here.

## LEG-020 | Bounded scale observations (2026-12-10)

Frozen `WeightModal/index.js` reads USB serial data, invokes the callback with decoded payload, and hides the modal; disconnect/error/hide do not consistently resolve the resolve-only `getWeight()` promise in `utils/index.js`. Global `removeAllListeners()` is not copied. `SalesMain/helper.js:64–144` contains weighted barcode, typed amount and scale paths; its multiplication/truncation and fallback behavior are not adopted as quantity policy. The separate `ScaleReadPort` is default unavailable. A future certified adapter must normalize the complete vendor frame into the exact SAMPLE `{kind:'READ',unit:'KG',kilograms:'1.025'}` projection; no native TEM/CAS raw protocol is inferred. Exact positive grams are returned with quantityAuthority NONE. Timeout, caller cancellation, disconnect, errors and malformed responses return UNKNOWN, with no retry. Abort scopes one read; a future real port must remove only its own subscriptions. No SDK, live basket mutation or weight policy is enabled.
