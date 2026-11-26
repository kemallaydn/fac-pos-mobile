# POS-MOB-050 | Durable status-read recovery outbox

## Delivered scope

This is a native SQLite outbox for exact recovery **GETs**. It admits two work
kinds with existing backend contracts:

| Kind | Existing endpoint | Stable intent identity |
|---|---|---|
| `SALE_STATUS` | `GET /api/v1/sale-recovery/status` | Original `clientTransactionId` |
| `HOLD_REVIEW_STATUS` | `GET /api/v1/sale-recovery/review-requests/{requestId}` | Original HOLD `requestId` |

There is no arbitrary URL, generic request body or mutable payload. Charge,
refund, print, close-day, submission and sale-sync commands are rejected rather
than represented as retryable jobs. Actual sale-recording and synchronization
receivers still have no published HTTP contract, so this PR does not invent them.

The native package is **unregistered**, and the worker/adapter require explicit
dependency injection. No scheduler, foreground hook, UI or background service is
enabled. A future caller must obtain targets from the corresponding persisted,
scope-bound operation and bind `isCurrent` to foreground/session generation.

## Durable identity and atomic history

Each task binds the canonical HTTPS origin fingerprint, actor, merchant, store,
terminal and client transaction. HOLD work additionally binds the exact case,
request and evidence UUIDs. All UUID inputs are canonical lowercase through the
shared native scope factory. The native journal computes SHA-256 over a versioned,
ordered reference containing the complete scope/target. That digest is a binding
check, not provider proof or authorization.

Enqueue commits the immutable work and its initial history event in one SQLite
transaction. A duplicate exact intent returns the existing row, including a final
row; it never resets attempts or creates a new request UUID. A conflicting target
under that identity fails. Terminal observations are not deleted/replaced, and
database corruption or an unsupported migration fails without wiping the database.

Every delivery transition automatically appends a versioned history event through
SQLite triggers. Failure to append history aborts the corresponding state change.
Work identity/reference and history rows cannot be updated, deleted or replaced.
The queue permits at most 200 unfinished jobs per origin/actor/merchant/store.
Retention of completed history remains a separate approved policy; this PR adds
no cleanup path.

## Leases, restart and retry

`claim` uses a native transaction to issue a 30-second random lease token and the
next version. Completion/retry compare scope, kind, intent, reference digest,
version, token and unexpired lease. A stale worker cannot acknowledge or reschedule
a reclaimed job. Distinct jobs can be leased independently.

An expired lease is conservatively recorded as `LEASE_EXPIRED`, then delayed before
another status GET can be claimed. The intent/reference remain unchanged. No
ambiguous mutation can be redispatched because mutation work is not admitted.
Native backoff starts at one second, doubles per attempt, and adds deterministic
reference-derived jitter of up to 25%. At most five claims are allowed; exhaustion
ends in `MANUAL_REVIEW`. There is no reset/force-retry operation. Wall-clock rollback
cannot advance an old row and may delay recovery until the clock is corrected.

Each explicit `runOne` invocation handles at most one item:

1. Verify current volatile session and fresh authorized store context.
2. Claim one durable read; no valid native result means no network dispatch.
3. Recheck role/context, then perform one exact existing status GET.
4. Check echoed scope and, for HOLD, exact request/evidence and `ownRequest=true`.
5. Recheck fresh context, then persist the exact lease observation.

OWNER/MANAGER can read sale recovery metadata; HOLD work requires OWNER. Session
expiry, background generation change or scope change prevents stale completion.
If current scope is lost after claiming, the lease remains durable for later
recovery. A lost native observation acknowledgement does not trigger another
transition in the same call.

| Outcome | Delivery handling |
|---|---|
| Strict matching metadata response | `OBSERVED` / worker `READ_OBSERVED` |
| Timeout, network unavailable, HTTP 408/429/5xx | Bounded native retry, or manual review at attempt five |
| 404, unauthorized/forbidden, malformed/foreign metadata, unexpected error | `MANUAL_REVIEW` |
| Unreadable native storage or lost current session/generation | Fail without a memory queue or fabricated empty result |

`OBSERVED` means the GET metadata was read. Even PENDING review metadata can be
observed. It does not mean paid, refunded, synchronized, approved, released or
resolved. This outbox never observes/clears the original sale/HOLD recovery journal.
Tokens and backend response bodies are not persisted.

The TypeScript unknown-data boundary snapshots exact own data descriptors through
the shared `dataRecord` helper before validation. Accessors are never invoked;
symbol/hidden extra fields and custom prototypes are rejected. Target kind is
selected from its own data descriptor and rechecked in the frozen snapshot, so a
changing getter cannot substitute a digest, command kind or native scope after
validation. Plain and null-prototype records with exact fields are supported.

## Verification

- **25/25 Jest cases PASS locally**: strict native adapter, GET routing, exact
  target/scope, transient/permanent failure classification, retry exhaustion,
  current-generation loss, concurrent calls, role loss, corrupt storage and lost
  acknowledgement/recreated worker, changing-accessor rejection without execution,
  symbol/hidden/prototype rejection and immutable native scope snapshots.
- **8/8 real SQLite tests PASS locally** using the exact Kotlin schema: file reopen,
  two-connection lease CAS, expired lease recovery, stale worker fencing, bounded
  retries, trigger-induced atomic rollback, immutable history/reference, scope
  isolation, command-kind rejection and queue bound.
- `tsc --noEmit` and targeted ESLint **PASS locally**.
- Android compile/instrumentation, actual process-kill execution and enabled
  authenticated staging are **NOT RUN for this change at authoring**. GitHub Actions
  and the separate native instrumentation work remain required evidence.

Source: mobile main `0f0a20b527865e51395278ce22fab839bb30fc10` and backend main
`f8b7175b9b76a3beba8c38b870289180890c71c6` existing recovery GET contracts.
