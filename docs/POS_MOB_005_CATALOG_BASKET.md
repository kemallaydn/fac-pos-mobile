# POS-MOB-005: Barcode lookup and local identity-only basket

## Feature
- Operations screen has a manual barcode entry compatible with keyboard-wedge scanners. No native OEM scanner SDK is claimed.
- A pre-provisioned operator must be authenticated, select a server-authorized store and enter the UUID of an **already trusted and activated** terminal. The UUID is a selector, not authorization. Wrong-store/terminal access returns 403 from the backend.
- The only network call is the verified GET /api/v1/catalog/items/lookup added in fac-pos-backend PR #41 (merged to main). API response is strictly parsed and must be FOUND/NOT_FOUND/UNKNOWN.
- FOUND displays stockCode, description, barcode. UNKNOWN never means a missing product or successful zero-price quote.
- Explicit Add creates a volatile non-monetary basket draft; quantities may be changed or items removed. Capped at 80 distinct products and 999 units per product; changed identity under a barcode is rejected.
- Draft clears on new login, logout, JWT expiration, server URL change and merchant/store selection change. It is never persisted as a sale or as a financial journal.
- Every visible action is a catalog/local quantity operation. There is no price, tax, inventory count, payment, refund, receipt, stock reservation, sale API, or retry of acquiring.
- PMS HTTP integration is default OFF on backend and live terminal issuer/provider onboarding is OPEN. Without a trusted activated terminal, read requests will be refused and no product will be added.

## Verification
- `tests/pos-catalog-client.test.mjs`: HTTP GET, JWT, scoped parameters, schema rejection, unknown provider and failure semantics.
- `tests/catalog-draft-model.test.mjs`: quantities, immutable updates, changed identity, over-limit and field stripping; never store price or card data.
- `__tests__/App.test.tsx`: unauthenticated catalog controls remain unavailable; finance remains closed.
- npm/TypeScript/ESLint/Jest GitHub CI must be checked on exact PR HEAD. Android native build/real SDK/customer device is not tested here.

## Next
Backend price/stock authority and trusted quote contract must be verified before adding monetary checkout. Native scanner SDK integration and terminal-identity delivery will replace the temporary manually entered authorized terminal UUID.
