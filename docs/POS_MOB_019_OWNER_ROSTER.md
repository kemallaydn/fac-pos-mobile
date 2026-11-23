# POS-MOB-019 | OWNER read-only operator list

## Business goal

A verified active merchant OWNER who selected a store can see the current roster of the same merchant without contacting a clerk or receiving password/account identities. A MANAGER, CASHIER, AUDITOR, user with expired token, unauthenticated user or foreign merchant does not get a roster control, and the server still enforces OWNER independently of client display.

## Contract

- Backend dependency POS-BE-021, [PR #48](https://github.com/kemallaydn/fac-pos-backend/pull/48). `GET /api/v1/merchants/{merchantId}/operators?limit=20&afterUserId=UUID` (last parameter optional). No owner ID sent by the app; only verified session bearer.
- Response must have exactly `merchantId`, `operators`, `nextAfterUserId`. Each entry permits only `userId`, `displayName`, `role`, `posUserActive`, `allActiveStores`, and `assignedStoreIds`. The typed decoder denies extra e-mail, password, identity, price, tax, payment or secret fields; duplicate users/store assignments and wrong merchant also fail.
- `nextAfterUserId` must be null unless the page includes exactly requested limit and cursor equals its last user. Client never assumes that an incomplete/faulty response is the end of the roster.
- The decoder also requires strictly ascending POS UUIDs, and every new page must start **after** the exact exclusive UUID cursor. Reversed, repeated or regressing pages fail closed before being appended.
- The panel is mounted only if current session merchant role is OWNER and a permitted store is selected. The backend verifies every request again. Explicit "Personeli görüntüle" action requests the first page; "Sonraki personel kayıtları" uses the verified cursor.
- No automatic polling, token persistence, analytics logging, auto retries, account management, role mutation or terminal activation. Names/pages stay only in React volatile memory. Logout/host/tenant/store/token change invalidates history and asynchronous callbacks.
- A local Turkish-case-aware name search and five-state role filter (all/owner/manager/cashier/auditor) narrow **only already loaded pages**, without making hidden server searches, changing pagination cursors or changing backend authority. The UI displays loaded vs filtered counts and explicitly warns about this boundary. For assigned roles, store UUIDs are translated to store names exclusively from the already authorized owner context, with no additional tenant request.
- On HTTP 401/403 or network loss, the app never fabricates operators. A failure to load a subsequent page does not append fake entries or claim completeness.

## Checks and dependency

- Node contract tests: URL/bearer/no request body, page cursor, exact DTO, malformed/foreign/PII response, wrong scope, 401/403 and single failed network attempt.
- React Jest: owner-only visibility, explicit load, role rejection, store scope reset, 403 feedback, and page append.
- Full exact-head TS/ESLint/Node/Jest CI is required before merge. Backend Java25/PostgreSQL16 CI and PR #48 merge are prerequisites for actual E2E.
- No certified device, manufacturer attestation, provider price/stock, fiscal receipt or acquiring integration is implied. Live money routes remain CLOSED.

- **Same-token identity context updates** also invalidate all loaded staff rows and cursors, even if the URL, selected store, bearer and expiry did not change. This prevents stale roster resurfacing after a role downgrade and subsequent restoration.

- A malformed or untrusted later page (`INVALID_RESPONSE`) invalidates the entire volatile roster/cursor, just like 401/403. Ordinary network loss can preserve already validated rows for explicit retry; no malformed data is appended.

- When Android changes AppState to `background` or `inactive`, the panel immediately invalidates outstanding requests and clears staff names, loaded pages, filters and cursors. Returning to foreground never auto-restores prior staff data; the OWNER must explicitly reload. This is in-memory privacy minimization, not a replacement for OS-native task-switcher screenshot protection or device lock testing.

- The authenticated OWNER roster GET now explicitly sends `Cache-Control: no-store`. The backend also returns `no-store`; this is defense-in-depth against accidental HTTP caching, not a guarantee against native screenshots.
