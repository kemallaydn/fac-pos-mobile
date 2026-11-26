# POS-MOB-049 — Separate sale outcomes and exact split tender

## Implemented

The mobile domain now mirrors the existing backend sale lifecycle and exact-amount
split tender. Payment, TMS recording, receipt and synchronization have independent
outcomes. Each stage starts once; UNKNOWN prevents another start and requires an
independently verified result. Payment confirmation alone is never COMPLETE.

The split-tender model admits at most 20 distinct CASH/CARD attempts. An IN_FLIGHT
or UNKNOWN attempt blocks every new attempt, including cash. Only a full exact
confirmation reduces remaining amount. A verified zero-movement decline permits
a separately initiated distinct attempt; the model never creates that attempt.
Partial approvals, currency/scale mismatch and reused evidence are rejected and
cannot be converted into decline or retry permission.

Amounts use canonical decimal strings at boundaries and bigint for arithmetic,
bounded to the backend signed-long nonnegative range. No Number conversion or
implicit currency/rounding occurs. Snapshots and nested attempts are immutable;
strict decoding rejects impossible stage ordering and forged extra fields.

## Verification

`contracts/backend/SaleLifecycle.java` is an unchanged, read-only source copy from
backend main `f8b7175b9b76a3beba8c38b870289180890c71c6`. The generator compiles and
executes that Java class, enumerating **17 reachable states and 272 event pairs**.
Node tests compare every mobile result/rejection and phase with this independent
backend oracle and verify the archived Java source SHA-256.

```sh
python3 scripts/generate-sale-lifecycle-fixture.py
node --experimental-strip-types --test tests/sale-lifecycle-domain.test.mjs
npx tsc --noEmit
npx eslint src/domain/sales
```

Ten local tests passed, including the exhaustive oracle, malformed snapshots,
timeouts, amounts above 2^53, maximum-long overflow, partial approval, currency
scale mismatch, evidence reuse, restart decoding and the attempt bound. Local
TypeScript and ESLint passed. Accessors are rejected without invoking them; own
data descriptors are copied once and sparse/accessor arrays are rejected before
replay. Exact-head GitHub Actions is tracked by the PR.

## Authority boundary and remaining integration

These are structural, dormant domain models. A `VERIFIED_*` event, decoded
CONFIRMED field, evidence UUID or fully funded result is **not authentication or
provider evidence**. No UI, NativeModule, HTTP endpoint, charge/refund dispatcher,
quote issuer, journal release, or production feature is connected to these
functions. They do not independently grant a sale permission.

The backend currently exposes no checkout/quote/tender/capture API. Actual sale
activation still requires its authoritative quote/evidence and durable admission
contract, the native journal boundary, and approved device integration. Existing
HOLD inspection/submission stays separate. Cash change, partial approvals,
vouchers and fiscal sequencing are not invented by this model.

## Sources

- [Backend SaleLifecycle](https://github.com/kemallaydn/fac-pos-backend/blob/f8b7175b9b76a3beba8c38b870289180890c71c6/src/main/java/com/fac/pos/sales/model/SaleLifecycle.java)
- [Backend SplitTender](https://github.com/kemallaydn/fac-pos-backend/blob/f8b7175b9b76a3beba8c38b870289180890c71c6/src/main/java/com/fac/pos/sales/model/SplitTender.java)
- [Explicit currency/minor-unit contract](https://github.com/kemallaydn/fac-pos-backend/blob/f8b7175b9b76a3beba8c38b870289180890c71c6/src/main/java/com/fac/pos/pricing/model/QuoteAmountCalculator.java)
