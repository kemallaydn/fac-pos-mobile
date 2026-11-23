# POS-MOB-021 | Verified UNPRICED draft restore preview

## Goal and existing shipped dependencies

- The existing `OwnDraftHistoryPanel` lets a cashier list and select the last 10 own saved UNPRICED product drafts under a verified merchant/store/terminal session.
- The server's GET `/api/v1/identity-drafts/{id}` already checks the caller, trusted terminal and original draft ownership. Existing two-step selection formerly fetched a draft and immediately replaced the volatile basket without showing a line-by-line difference.
- The new flow introduces an explicit **read-only preview between fetching and applying** a saved draft, without any financial operation. Existing draft DELETE confirmation and save-as behavior remain unchanged.

## Behavior

1. The cashier lists their own drafts and selects a row. The first confirmation fetches the exact draft ID under the still-valid selected scope.
2. The UI checks server draft version and item count against the selected history summary, then shows identity-only differences against the current basket: new barcodes, removed barcodes, changed quantities and changed product identity under an existing barcode (stock code or description). No line is overwritten at this stage.
3. "Önizlemeyi onayla ve geri yükle" is a separate explicit action. The client repeats the authorized GET and requires the same `draftId`, `version`, item count **and full ordered product identity/quantity list** as the preview. Only then does the parent receive the freshly fetched snapshot.
4. If the local basket, authorization context, merchant/store/terminal/base URL, expiry, network, snapshot, draft version or item identities change, the UI does **not** overwrite or silently retry. A cancelled or failed preview is not automatically reused.
5. Preview data is volatile and invalidated on background/inactive app state. It is never written to disk or analytics.

## Safety and UX

- The comparison is a pure bounded function: at most 80 unique barcode rows, each positive integer quantity at most 999. Duplicate/invalid barcodes and blank identity fields fail closed.
- Missing or changed barcode identities are visible individually; the UI shows old/new quantities and the product description. Identical drafts show zero changes instead of inventing a modification.
- A successful preview is **not a sale, price authorization, stock reservation, payment, terminal attestation or fiscal receipt**. No financial, device SDK or vendor endpoint is introduced.
- This is optimistic read-before-apply. A later unrelated concurrent server mutation is not a persisted transaction; subsequent saving still depends on existing expected-version CAS. Hardware and full backend tests remain separate.

## Tests and release gate

- Pure Node test: `node --experimental-strip-types --test tests/draft-restore-preview.test.mjs`.
- Jest: `__tests__/OwnDraftHistoryPanel.test.tsx`: no immediate overwrite, diff summary, explicit cancel, changed server version, changed local basket and ambiguous second read.
- Run the existing `pos-mobile-javascript-verify` CI (Node/TS/ESLint/Jest) and source contracts on the **exact PR head** before merge, then post-merge main CI.
- Backend requires its shipped saved-draft read contract. All money/payment/production and physical POS gates remain off.
