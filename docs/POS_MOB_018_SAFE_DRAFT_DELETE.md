# POS-MOB-018 | Delete own saved UNPRICED draft

## Cashier workflow

- Authenticated cashier selects merchant/store and an eligible trusted terminal, opens **Kayıtlı taslaklar** and lists up to 10 own metadata-only records.
- A separate **Bu taslağı sil** button selects the exact draft UUID and version from that history list. **Kalıcı silmeyi onayla** is a distinct second gesture. Changed local basket, login/session/store/terminal/host context invalidates the pending confirmation.
- The client sends `DELETE /api/v1/identity-drafts/{id}` with server-authorized scope query parameters and expectedVersion. It does not send product lines, money, credentials or customer data in a body.
- Exact 204 confirms only the nonfinancial draft record is gone. The current local product basket remains unchanged. The visible history list is invalidated, so the cashier explicitly reloads it.
- A response lost after dispatch, 409 concurrent revision, 401/403 or malformed status must **never** be considered a successful deletion. No automatic retry; reload history before choosing a next action.
- If the deleted ID was the currently adopted saved draft, clear only its saved ID/version. Keep the local product list, allowing a new safe POST instead of a stale PUT.

## Implementation and checks

- `PosApiClient.deleteIdentityDraft`: verified access token, UUID and positive integer version, DELETE only with no body, exact 204, no retries, explicit unknown transport status.
- `OwnDraftHistoryPanel`: two-stage confirmation, generation guard, in-flight lock, scope reset and history invalidation; never calls `onRestore` for deletion.
- `IdentityDraftPanel`: clears a matching deleted saved revision but preserves the local barcode/quantity list.
- Node network contract regression and React/Jest UI regression cover success, double gesture, wrong version, loss of response, changed basket and active ID cleanup.
- Backend dependency: POS-BE-020 [PR #47](https://github.com/kemallaydn/fac-pos-backend/pull/47). Do not advertise feature as complete until both feature CI suites and backend merge pass. Physical POS hardware is separate and remains NOT VERIFIED.

This is not a payment reversal, product deletion, stock adjustment or fiscal operation. Unpriced drafts do not authorize checkout.
