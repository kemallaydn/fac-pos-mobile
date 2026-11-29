# LEG-135 | Proof-gated, read-only receipt outcome surfaces | START

| Field | Verified source |
| --- | --- |
| Agent / tool | ChatGPT via connected GitHub source API |
| State | STARTED |
| UTC | 2026-11-29T13:13:19.283Z |
| Repo / branch | kemallaydn/fac-pos-mobile / feat/leg-135-receipt-outcome-source |
| Mobile main | f0223ff9da5611429126f6cc695df5799413e7b7 (verified, branch based here) |
| Backend main | 7fae1c536e3608c17cad010be017b632b5120d41 (before pending backend #171 merge) |
| Open PRs at START | Mobile 0; backend PR #171 is OPEN, exact head 7cae2331f9b54a1617f1022c24f24b85c28e83c4, Java25 CI #46266193201 QUEUED |
| Issue | https://github.com/kemallaydn/fac-pos-mobile/issues/158 (LEG-135; keep OPEN) |
| Frozen source | read-only mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/OrderSalesDetail.js |
| Protocol | AGENTS.md -> AI_HANDOFF.md -> SESSION_STATE.md -> docs/agent/SESSION_PROTOCOL.md -> live state and current file |

## OBSERVED legacy characterization

- Legacy `OrderSalesDetail.js` renders a locally generated receipt/cart code as QR and can send it via WhatsApp, SMS or mail, or request printing; returning home clears cart/total.
- `componentDidMount` has a TMS `sendTransactionLog` call **commented out** for cash-at-register scenario; the source does NOT demonstrate independent payment, TMS, fiscal, provider and receipt success evidence prior to sharing or clearing the cart.
- The file references sensitive customer phone/email, QR and native print/KeyEvent. Do not import those SDKs, fake the receipt, send notifications or clear the basket in a source-only parity slice.

## Scoped source-only milestone

- Add a tiny, typed, **read-only** presentational model and preview panel under `src/features/receipt`, not connected to any live checkout/navigation/API. It may classify:
  - SUCCESS only if a **trusted backend evidence boundary** explicitly reports confirmed payment AND TMS AND fiscal AND receipt;
  - FAILURE only for an independently confirmed payment decline with no downstream actions started;
  - HOLD for absent/local/unverified/partial/unknown results, or ANY downstream failure after a confirmed payment, to avoid declaring a missing charge or triggering retry.
- UI: reusable `PosNotice` accessible light/dark status; no QR/print/share/SMS/email, transaction ID/merchant metadata, browser actions, receipt code, financial request, cart clear or provider SDK. Explicit source-preview message.
- Tests should show incomplete/UNKNOWN/legacy local code never success; full trusted-model fixture can select success **in an isolated component test only**; receipt after payment confirmed but TMS failure stays HOLD; independent verified payment decline gives failure; no executable action.
- IMPORTANT: the string `source: AUTHORIZED_BACKEND` in a model is **not cryptographic proof**. No actual authenticated backend result endpoint exists in this feature; do not wire this model into live app until verified server evidence, authorization and signed contract are available.
- Update LEG-135 matrix N->P ONLY for isolated source UI, design doc, status/implementation plan. Real device/staging/accessibility/provider/fiscal tests NOT RUN and issue OPEN.

## NEXT

1. Commit this START checkpoint before code.
2. Add pure model + component + Jest; no existing app runtime behavior changes.
3. Open Refs #158 PR, verify both exact current PR HEAD Mobile JavaScript/TS/ESLint/Jest and source contracts workflows SUCCESS before merge; record PAUSE/END.

## CHECKPOINT | 2026-11-29T13:14:34.110Z | IN_PROGRESS, before PR

- Implemented `src/features/receipt/receiptOutcomeModel.ts` with typed future backend phase proof and fail-closed HOLD (null, local, any unknown/in-flight/partial, post-charge TMS/fiscal/receipt failure); isolated SUCCESS preview only all four CONFIRMED server-shaped fixture; failure preview only server-shaped independently REJECTED payment and all later stages NOT_STARTED. A source property string alone is not trust.
- `src/features/receipt/ReceiptOutcomePreview.tsx`: shared `PosNotice`, accessible header/announce, light/dark, default HOLD, no interactive/share/print/QR/native/payment/clear; component NOT mounted in live AppShell.
- `__tests__/Leg135ReceiptOutcomePreview.test.tsx` exercises above cases and no-action light/dark component. `docs/design/LEG_135_RECEIPT_OUTCOME_PREVIEW.md`, canonical matrix LEG-135 N→P **only isolated source**, append-only PROJECT_STATUS and IMPLEMENTATION_PLAN. Last code/docs commit `412358b174814783756272de6480229cd383086b`.
- Local Node/TypeScript/Jest/Android NOT RUN from GitHub source connector. Current backend PR #171 CI in progress; unrelated mobile change, no API/schema/package changes.
- NEXT open `Refs #158` PR; inspect exact current HEAD JavaScript/TS/ESLint/Jest and source contracts workflows. Squash only both SUCCESS and mergeable. Keep LEG #158 OPEN for signed backend staging, fiscal/device and design QA.
