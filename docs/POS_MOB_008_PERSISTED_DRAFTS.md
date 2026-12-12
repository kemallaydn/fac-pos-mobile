# POS-MOB-008 | Persist and restore unpriced product-identity drafts

## Implemented
- In Operations, a cashier with an authenticated session, authorized store and selected eligible terminal can **Taslağı kaydet**.
- Initial POST `/api/v1/identity-drafts` omits draftId. The backend uses a securely generated UUID; no insecure client-side Math.random or device ID is used.
- Subsequent explicit saves use PUT `/api/v1/identity-drafts/{id}` with saved `expectedVersion`. A 409 means the draft changed elsewhere and is never silently overwritten.
- Revisions use the server's positive signed 32-bit integer range (1–2147483647). The last revision remains readable and deletable; updating it is disabled and the operator can explicitly use **Farklı kaydet** to preserve the existing draft. No automatic new draft or retry occurs.
- Successful POST/PUT acknowledgements must contain the exact submitted ordered identity lines and the expected next revision. A mismatched acknowledgement is not treated as a successful save.
- **Son taslağı geri yükle** calls GET `/api/v1/identity-drafts/recent?merchantId&storeId&terminalId`. This works even after app restart without storing sensitive local identifiers, after the operator reauthenticates and selects the same trusted terminal.
- Existing nonempty basket requires a second confirmation before replacement; 404 preserves the list; network ambiguity and timeout never trigger an automatic save retry.
- Backend responses and request lines are strictly validated as `{barcode,stockCode,description,quantity}` only; status must be **UNPRICED**. Any extra price/amount/tax/payment field, duplicate barcodes, invalid quantity or mismatched tenant scope is rejected.
- The server authorizes every request against current membership and trusted activation; client terminal selection alone is NOT sale authorization. On terminal/store/login change the in-memory draft panel remounts and forgets previous server draft ID.
- Saved rows are display metadata provided by the operator, not newly verified PMS items, trusted stock, approved price, actual sale, payment, fiscal receipt or offline journal.

## Verification
- Typed HTTP `saveIdentityDraft`, `recentIdentityDraft` and `getIdentityDraft`: strict Node tests for POST/PUT, CAS, 404/409/401, malformed/financial/tenant-wrong responses.
- React Jest UI regression: save+versioned update, confirm before overwriting basket, empty basket restoration.
- Existing barcode/terminal/cart tests run unchanged except providing basket onReplace callback.
- Exact-head JavaScript/TypeScript/ESLint/Jest and source-contract CI must be green before merge. Real Android device and live POS/PMS SDK certification still OPEN.

## Next
Source-authenticated PMS price/currency/scale/VAT and stock contract, then monetary sale state; safe offline outbox and certified payment remain disabled.
