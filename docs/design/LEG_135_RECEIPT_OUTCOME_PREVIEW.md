# LEG-135 | Receipt outcome: success, HOLD and failure are distinct (source-only)

**Linked issue:** [LEG-135 #158](https://github.com/kemallaydn/fac-pos-mobile/issues/158) remains OPEN for security, provider and real design-QA. **Matrix P means an isolated read-only UI source foundation, not a working receipt screen.**

## Pinned historical source characterization (OBSERVED)

`mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/OrderSalesDetail.js`:
- Derives a `receiptCode` from legacy total state and displays it as a QR; includes local WhatsApp, SMS, email and barcode/print actions. Back to Home calls `cleanAll` and `clean`, clearing sale/cart state.
- The `componentDidMount` TMS `sendTransactionLog` call is commented out for a cash-at-register path. The screen itself does not demonstrate independent verified acquiring, TMS recording, fiscal receipt issuance and receipt delivery authority.
- Real phone/email, dynamic WhatsApp links, native printer bridge, QR and cart reset are **not** safe to migrate as evidence of transaction completion. Old local code and a successful SMS/print are not a verified payment, TMS, fiscal or delivery outcome.

## New isolated, proposed-only UX model

`src/features/receipt/receiptOutcomeModel.ts` defines distinct payment / TMS / fiscal / receipt phases, each `NOT_STARTED`, `IN_FLIGHT`, `UNKNOWN`, `CONFIRMED` or `REJECTED`. `source` distinguishes `UNVERIFIED_LOCAL` and a FUTURE `AUTHENTICATED_BACKEND` proof boundary. **The string value alone is not cryptographic proof, trusted server DTO, device attestation, status reconciliation or a permission. No existing live service populates it.**

| Input from a future verified backend | Read-only preview classification | Safety implication |
| --- | --- | --- |
| No evidence, local/QR/HTTP 200, or incomplete/UNKNOWN phase | HOLD | Never imply a completed sale, declined charge or issue receipt |
| Fully, independently confirmed payment AND TMS AND fiscal AND receipt | SUCCESS **preview only** | Can be presented only after independently reviewed authoritative backend evidence; the local fixture is not evidence |
| Explicit verified payment REJECTED with TMS/fiscal/receipt all NOT_STARTED | FAILURE **preview only** | A confirmed rejection of this attempt does not grant new payment authority |
| Confirmed payment with rejected/unknown TMS, fiscal or receipt | HOLD | A downstream failure may follow a captured payment; do not label no-charge/failed transaction or automatically retry |
| Any unknown or out-of-order combination | HOLD | Require read-only authorized reconciliation |

`ReceiptOutcomePreview.tsx` uses shared accessible `PosNotice`, light/dark semantic palettes and header semantics. The default input is absent => assertive HOLD announcement; message warns not to retry charge. Even all-CONFIRMED **test fixture** displays `Örnek` and `Salt okunur tasarım örneği`, not a live receipt.

There is **no** navigation link, no Kasa integration, no real backend evidence, no QR generation, share, mail/SMS, printing, native module, payment, refund, cart clear, transaction UUID rendering or provider call. Importing this preview into live checkout without verified auth/device/staging security review would be unsafe.

## Source and verification gates

- New `__tests__/Leg135ReceiptOutcomePreview.test.tsx`: null/undefined/local evidence always HOLD; unknown/in-flight/partial/downstream rejection HOLD; all-CONFIRMED server-shaped fixture returns preview SUCCESS; independently confirmed payment decline and no downstream events yields preview FAILURE; no provider or financial actions; light/dark, assertive accessible HOLD, shared tokens.
- Existing `__tests__/PosDesignPrimitives.test.tsx`, `App.test.tsx` and full navigation/financial HOLD regressions must stay green.
- Before merging require **both exact-current-mobile-PR-HEAD** `POS Mobile JavaScript baseline verification` (TS/ESLint/Jest/source HTTP) and `POS Mobile source contracts` completed SUCCESS and conflict-free PR. Local Node/Android tests NOT RUN from connected GitHub source API.
- Still **NOT RUN / OPEN:** real backend signed correlation/result DTO, authenticated verified merchant/store/terminal, payment/TMS/fiscal independent proof, cross-screen and crash recovery, real receipt issuing/safe delivery, fiscal/certified printer vendor, physical Android 360–1280dp, 200% TalkBack, operator design-QA and staging provider E2E. No finance enabled and LEG issue #158 remains OPEN.
