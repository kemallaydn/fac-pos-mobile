# POS-MOB-016 | Own saved draft picker

- In Operations, after an authorized store and server-eligible terminal have been explicitly selected, **Kayıtlı taslaklar** can list up to 10 own recent UNPRICED draft summaries.
- Backend POS-BE-019 (PR #45) independently verifies the JWT, SELL store membership, trusted terminal activation/key and exact merchant/store/terminal/operator ownership before returning metadata. No full basket items are returned by the history list.
- Selecting a history row requires a **second explicit confirmation**. Only then does the client call the existing author-scoped GET /api/v1/identity-drafts/{id} API, validate the response's tenant/store/terminal, and ensure version and item count still match the chosen summary.
- If the basket changes after selection or while the request runs, the restore is rejected; no local items are overwritten. The selection and outstanding requests are revoked on bearer/session/store/terminal/host changes.
- Empty history, authorization failures, malformed schema, false PAID/price fields, duplicate IDs and network errors do not create products or claims of successful restoration.
- Restored lines contain only barcode/stockCode/description/quantity, still UNPRICED. This is not a payment, receipt, price/tax quote, stock reservation or offline financial journal.
- Node strict contract tests and React/Jest confirmation, changed-basket and stale-version tests included. Exact HEAD Mac CI and physical device testing remain separate gates.
