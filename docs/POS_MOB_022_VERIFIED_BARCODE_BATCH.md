# POS-MOB-022 | Bounded, verified barcode batch (UNPRICED)

## User outcome

A cashier on a verified POS session, authorized merchant/store, and **backend-listed, trusted terminal** can paste a small list of barcodes and verify **all identities before any basket edit**. A batch of up to 12 scanner/clipboard lines adds no money, price, tax, inventory delta, receipt or payment. This is an in-memory draft productivity feature, not a POS sale.

## Contract, authorization and failure rules

- UI appears only after the existing server-eligible terminal selection. The existing strict `lookupCatalog` GET uses the exact bearer, merchant, store, terminal and barcode for every unique line. A result is admitted only for `FOUND` with matching barcode; NOT_FOUND, UNKNOWN, mismatch, revoked scope, invalid JSON or timeout reject the **entire** batch.
- Enter one barcode per line, max 12 scans and 820 raw characters. A duplicate barcode is intentionally counted as another unit, not an invented new product. Invalid blank/interior lines, injection characters, 80-unique-product cap, 999 quantity cap and identity conflicts fail closed before committing.
- Read-only lookup bursts are limited to groups of three and never auto-retried. Even verified data can become stale; **after explicit preview**, the final confirm performs the same scoped GETs again. It only applies when all product identities and the entire starting basket still match.
- Zero partial mutations: a single `batch-add` reducer action validates all scanned items using the already existing identity-only `addCatalogItem` invariants. Any failure leaves the old reducer state and undo slot unchanged. A successful batch creates one undo slot, restoring the pre-batch basket in one step.
- Changing barcode text, basket, session, merchant/store, token, host, terminal, or app foreground/background invalidates the preview/in-flight generation. The UI never silently replays a mutation or trusts a prior selection.
- Error messages are generic and omit credentials, raw provider error bodies and product details from failed requests. No data is written to disk, analytics or financial journals.

## Evidence and release gates

- Pure `barcodeBatchModel.ts` plus `tests/barcode-batch-model.test.mjs`: strict parsing, duplicate units, immutable atomic proposal, mismatch, bounded quantity/products, field allowlist.
- `basketHistoryModel.ts` plus `tests/basket-history-model.test.mjs`: full atomic batch, single-step undo and refusal of partial/malformed batch.
- `BulkBarcodePanel.tsx` plus `__tests__/BulkBarcodePanel.test.tsx`: 2-phase verification, invalid/UNKNOWN rejection, stale basket and role, changed identity, double-tap, app background.
- Existing React Native CLI workflows (Node24, TypeScript, ESLint, Jest, source contracts), exact-head green CI and post-merge main validation required. Physical scanner and native-device tests are still user's responsibility. The existing backend catalog GET is the only server dependency; no provider/new backend mutation exists.

Do not confuse this feature with bulk checkout, stock reservation, offline sale, payment authorization or fiscal printing. All remain disabled pending approved provider/device contracts.
