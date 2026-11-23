# POS-MOB-020 | OWNER operational audit history

## Goal

Allow an active merchant OWNER to review already-recorded staffing, store assignment and terminal trust lifecycle changes on Home without exposing payment/provider/reference-vault details or enabling administration writes.

## Backend dependency

- [POS-BE-022 #49](https://github.com/kemallaydn/fac-pos-backend/pull/49), stacked on backend #48. The mobile dependency is [POS-MOB-019 #29](https://github.com/kemallaydn/fac-pos-mobile/pull/29).
- `GET /api/v1/merchants/{merchantId}/audit-events?limit=20&beforeAt=ISO_TIMESTAMP&beforeId=UUID`. Two cursor fields are mandatory together; omit both on initial load.
- Only `merchantId`, `events`, `nextBeforeAt`, `nextBeforeId` are accepted. Each event contains exactly `eventId`, `action`, `occurredAt`, `actorUserId`, `subjectId`, `storeId`, `terminalId`.
- Allowed actions: membership grant/change/deactivation, operator provisioning, store assignment, terminal registration/suspension/revocation/activation, and trusted-device key admit/revoke. Unknown action including provider, payment, fiscal or reference-vault events is rejected; extra approval/secret/email/identity/amount fields cause `INVALID_RESPONSE`.
- Cross-tenant merchant UUID, non-UUID identifiers, duplicate events, malformed timestamp, mismatched cursor or more entries than requested are rejected. The backend enforces independent active OWNER authorization on every request; the client owner role is a display gate only.

## UX and failure states

- Home shows audit section only for a currently valid OWNER with an authorized selected store. Explicit load, older-page action, and staff/terminal visual filters. Filters use **only already-loaded rows** and do not claim an entire-merchant search. No auto polling, background sync, offline archive or analytics logging.
- Rows show Turkish human-readable action, a locally formatted timestamp and authorized store name when available. No raw identity/account IDs, approval references, payment amounts or terminal secrets rendered.
- Any logout, expired token, base URL, merchant or store switch clears volatile list state and invalidates asynchronous requests. A failed next page cannot silently append entries; network failures/401/403 never fabricate success or retry.
- This is not a complete financial audit export, trusted evidence attestation, end-of-day report or authorization to perform terminal operations. Payment and fiscal APIs remain disabled.

## Verification and release

- Node HTTP/decoder regression: URL/headers/query, no body, strict object fields/action allowlist, cross-tenant rejection, timestamp+UUID cursor, invalid inputs, 401/403 and one-attempt network loss.
- React Jest: OWNER-only visibility, explicit load, local filters, correct pair-cursor pagination, 403 fail closed, store-scope state reset.
- Exact-head TypeScript, ESLint, Jest, Node source CI mandatory; backend Java25/PostgreSQL16 CI and merges of the stacked PRs mandatory before staged E2E.
- Real Android tests and independent production security review remain OPEN. Do not modify `kemallaydn/mobile-sales-new`.

- Refreshed server authorization context also wipes volatile pages and cursors when the **same bearer** changes OWNER role or store grants, then restores them. Previous data must not resurface after a role downgrade.

- Composite audit keys must be **strictly descending**, and each event must be strictly older than the optional `beforeAt/beforeId` pair. The client compares timezone-normalized whole seconds and **nanosecond fractions** rather than rounding to JS milliseconds. It rejects reversed, repeating, and regressing pages before they reach React state.

- A malformed later page invalidates the complete volatile audit history and cursor. Revoked sessions (401/403) behave identically. Transient network loss may keep earlier verified pages without appending new ones.

- On `AppState` background/inactive, volatile audit history, paging cursor and pending request generation are discarded. Resuming does not automatically retrieve them. This prevents stale in-app history resurfacing, but physical task-switcher screenshots / native secure-window behavior require separate device validation.

- OWNER audit GET explicitly sends `Cache-Control: no-store` and backend replies `no-store`; sensitive history must not enter an HTTP cache.

- Date validation rejects calendar overflow (`Feb 30`, `Apr 31`) and `24:00:00`, even where JavaScript `Date.parse` silently normalizes them. Valid leap-day dates and microsecond offsets remain accepted.
