# POS-MOB-006 | Server-scoped eligible terminal selection

## Implemented
- Operations > Barkod reads GET /api/v1/terminals/eligible with verified in-memory JWT and the already-authorized merchant/store UUIDs from /auth/context.
- The operator chooses a returned POS code, never types a terminal UUID. The client strict-parses a bounded list of up to 100 unique {id, code} pairs; extra fields (including secrets/credentials), duplicate IDs/codes or non-UUIDs fail closed.
- Selecting or refreshing the terminal invalidates any in-flight barcode result and clears the volatile identity-only basket. Changing store, session or backend URL discards terminal choices; stale responses are ignored.
- 401/403/network failures and an empty list never create an assumed terminal or enable the lookup button.
- The catalog lookup still requires independently verified backend authorization. Terminal selection does NOT prove physical device possession or authorize charging.
- Backend contract: fac-pos-backend PR #42 merged, GET /api/v1/terminals/eligible. Only active candidates with validated store membership, SELL permission, matching activated trusted key and unexpired credentials are returned. Provider, fiscal receipt and card payment remain unavailable.

## Verification
- `tests/pos-eligible-terminal-client.test.mjs`: token/URL/UUID/schema/injection checks.
- `__tests__/CatalogTerminalPicker.test.tsx`: UI selection and refusal to enable barcode when no eligible terminal.
- Existing barcode/quantity-only basket tests continue to run. Exact-head CI must be checked and native device/SDK testing is still open.

## Next
Trusted current-device binding (not merely terminal selection), PMS authoritative price/tax/stock quote and offline journal, followed by bank/TMS-certified payment.
