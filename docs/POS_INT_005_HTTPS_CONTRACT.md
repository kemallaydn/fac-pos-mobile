# POS-INT-005 — HTTPS recovery contract integration

## What this gate proves

The production `PosApiClient` uses its normal `fetch` transport against an actual
TLS socket. The production HOLD submission coordinator, its preview verifier and
session checks are compiled from the repository for the test. No replacement
client, fake fetch, invented checkout route or provider implementation is used.

The peer is an explicitly **SAMPLE Node HTTPS server**, not the Java backend. It
returns authored synthetic responses checked against schemas extracted from
`kemallaydn/fac-pos-backend` commit
`f8b7175b9b76a3beba8c38b870289180890c71c6`:
`src/main/resources/contracts/openapi/fac-pos-v1.yaml`.
The committed snapshot records the complete source file's SHA-256, operation
identity, bearer requirements, exact parameters, lack of request bodies and the
transitive response schemas. The samples are **not backend-generated execution
results**. This gate does not execute Spring, identity-login, PostgreSQL, Android
SQLite, a vendor SDK or a staging deployment.

| Shipped source contract | Covered behavior |
| --- | --- |
| `GET /api/v1/system/ping` | Process ping and normal TLS certificate verification |
| `GET /api/v1/auth/me` | Bearer token and strict provisioned-user response |
| `GET /api/v1/auth/context` | Current actor/store/role context and revoked OWNER response |
| `GET /api/v1/sale-recovery/status` | Exact four-ID scope, no body, no-store, strict metadata |
| `GET /api/v1/sale-recovery/reconciliation` | Exact OPEN case used in the final preview check |
| `GET /api/v1/sale-recovery/evidence` | Exact five-ID scope and page/limit, immutable evidence preview |
| `POST /api/v1/sale-recovery/review-requests/{requestId}/submit` | Persisted request UUID, exact evidence/scope query, empty body, single dispatch |
| `GET /api/v1/sale-recovery/review-requests/{requestId}` | Exact request/evidence/ownRequest recovery; no duplicate POST |

The recovery and request routes remain behind their existing backend flags. Their
presence in source is not evidence that they are enabled on a deployed server.
The SAMPLE server's 401/403 cases prove client handling, not backend authorization
enforcement; backend authorization remains covered by its own integration gates.

## Executable verification

With Node 24, OpenSSL and installed locked JavaScript dependencies:

```sh
npm ci --ignore-scripts --no-audit --no-fund
node --test tests/integration/https-recovery-contract.test.mjs
```

The JavaScript CI workflow runs this command after TypeScript, ESLint and Jest.
It is nested under `tests/integration` so the earlier dependency-free
`tests/*.test.mjs` gate does not import TypeScript before `npm ci`.

Each run creates a temporary **self-signed SAMPLE HTTPS leaf** (not a CA)
with OpenSSL config SAN entries for `localhost` and `127.0.0.1`. Its exact
public certificate is copied to a disposable `trust.pem` file. The trusted child
pins **that exact leaf only** using `NODE_EXTRA_CA_CERTS` and Node's strict TLS
verification; no system or global machine trust store is modified. This avoids
macOS self-hosted Node 24's failure to validate a separately generated test CA
chain while still requiring a real authenticated TLS handshake. The untrusted
child receives no pin and **must reject before any HTTP request**. This gate
tests exact-peer trust and fail-closed rejection; it is not a substitute for
validating an actual staging server's CA chain or provider certificates.

The config form also works with macOS OpenSSL/LibreSSL without `-addext`.
Private keys live only in a temporary directory with mode 0700; keys have mode
0600. Cleanup runs in `finally`. No key or certificate is committed or uploaded.
The test never sets `NODE_TLS_REJECT_UNAUTHORIZED=0`, removes inherited Node
test-worker settings and demands expected trusted/untrusted child test counts.

The ten trusted scenarios and one untrusted scenario cover:

- All eight positive request/response contracts and all validation keywords in
  the pinned schema subset; unexpected schema keywords fail the gate.
- Exact method/path/query, bearer header, no request body or content type, and
  `Cache-Control: no-store` on recovery calls.
- 401/403, foreign store, malformed JSON, extra fields and cross-scope responses.
- Bounded timeout and refused redirect with no automatic retry or redirect follow.
- A SAMPLE peer recording the HOLD request and dropping its response. The real
  coordinator remains blocked, then a recreated coordinator reads the same
  persisted request and recovers with GET only. Total POST count remains one.
- Successful POST receipt remaining pending until exact authorized GET; foreign
  request ownership/evidence preserving the local obligation.
- Fresh OWNER revocation aborting before local preparation and POST.
- The staging script itself executing five GETs over TLS against the SAMPLE peer,
  without logging token, scope IDs or records.

The file-backed journal is a test-only injected port. It persists and fsyncs
synthetic IDs before POST and supports coordinator recreation; it does **not**
certify native SQLite atomicity or actual Android process-kill recovery. Those
remain the POS-MOB-050/053 native tests and physical-device acceptance work.
Observing a PENDING request never approves a payment or releases the OPEN case.

## Updating the backend snapshot

Use a verified checkout of the backend at the intended full commit SHA. The
maintenance extractor needs Python with PyYAML; neither is a dependency of this
HTTPS CI gate. The extractor reads an existing local file and makes no network
request:

```sh
python3 scripts/snapshot-backend-recovery-contract.py \
  --backend-openapi ../fac-pos-backend/src/main/resources/contracts/openapi/fac-pos-v1.yaml \
  --backend-commit f8b7175b9b76a3beba8c38b870289180890c71c6
```

Review the snapshot diff, source SHA-256, backend commit and corresponding sample
changes together. This pinned gate cannot discover a newer backend deployment or
remote contract change on its own. Re-running the extractor against the current
pinned file produces identical output.

## Opt-in read-only staging smoke

Real staging execution is **NOT RUN**: no approved staging URL, issued session,
enabled recovery gates or seeded scope was supplied. The harness is ready to run
once that environment exists. It uses the same production client with certificate
verification enabled and performs no login, HOLD submission, approval, charge,
refund, print, synchronization write or day close.

Provide these values using the operator's secure environment/session mechanism;
do not place them in source, workflow files, PR descriptions or shell history:

| Environment variable | Requirement |
| --- | --- |
| `FAC_POS_STAGING_BASE_URL` | Approved HTTPS API origin |
| `FAC_POS_STAGING_ACCESS_TOKEN` | Short-lived issued bearer session; never printed |
| `FAC_POS_STAGING_MERCHANT_ID`, `FAC_POS_STAGING_STORE_ID` | Existing authorized scope |
| `FAC_POS_STAGING_TERMINAL_ID`, `FAC_POS_STAGING_CLIENT_TRANSACTION_ID` | Optional complete pair for an existing seeded sale; adds status GET |
| `FAC_POS_STAGING_CASE_ID`, `FAC_POS_STAGING_REQUEST_ID` | Optional complete pair with sale IDs for an existing request; adds exact request GET |

```sh
node --experimental-strip-types scripts/verify-staging-readonly.mjs
```

The harness checks ping, current user and current context first. It requires the
configured store in that user's context, OWNER/MANAGER for sale metadata and OWNER
for HOLD metadata. Partial ID groups fail before networking. A company test CA may
be trusted explicitly with `NODE_EXTRA_CA_CERTS`; disabling TLS verification is
rejected. Success prints only the number of checks; failure prints only a bounded
error category, without server bodies, URLs, tokens or IDs. Exit status is nonzero
on error. A disabled recovery flag may legitimately return FORBIDDEN, and a missing
reservation may return HTTP_ERROR; neither is interpreted as an absent payment.

This read-only smoke checks deployed transport/schema compatibility. Live HOLD
submission, backend transaction behavior, device hardware, printer/TMS/e-archive
integration and financial acceptance require their separately approved fixtures
and runtime. This PR does not enable those flows.

## Authoring results (2026-11-26)

- Local HTTPS gate: 10/10 trusted scenarios and 1/1 untrusted scenario PASS.
- Existing dependency-free source gate: 145/145 PASS on this isolated baseline.
- New test/harness ESLint and TypeScript checked before publication; exact-head CI
  is required independently. Live staging and physical-device checks NOT RUN.
