# Legacy behavior, API and rule evidence catalog

## Source and evidence classes

Legacy read-only reference: [mobile-sales-new pinned tree](https://github.com/kemallaydn/mobile-sales-new/tree/6e58d67e28e2383cfb5152a43b7ae5d874d92718). Classification: **OBSERVED SOURCE** means code path/source signature, not provider authorization; **NEEDS CHARACTERIZATION** means no authoritative positive/negative fixture; **PROPOSED SAFETY** is intentionally new behavior, not an old-app claim.

## Frozen app route inventory

`App.js` registers 24 screens: Login, Home, OrderSalesDetail, SalesMain, Payment, GiftCardPaymentScreen, Settings, PriceLookup, RefundOperations, OtherOperations, CustomerOperations, CustomerAddScreen, AdvanceWithdrawal, Collections, HadiOperations, CollectionsOtherOperations, Reports, Web, WebPayment, Refund, EArchiveInvoice, ProfiloSettings, OtherSettings (23 named route registrations; route names are the source of truth). In addition it mounts global Modal, Camera and OTP controls. Compare each route and its caller, role, back/timeout/offline cases; never assume a mounted route is reachable in every configuration.

## Source-observed business rules / important ambiguities

| Rule ID | Evidence | What old source does / proposed migration boundary |
|---|---|---|
| BR-01 | `src/network/Login.js` | Login calls a legacy user service and maps successful envelope to user state. Admin login exists separately. **New:** verified identity and scoped POS authorization, no copying credentials/config URLs. |
| BR-02 | `src/screens/Home/Small/index.js` | Menu can include configurable external URLs, and home requests item categories and product list. **New:** allowlisted origins only, bounded fetch and scoped catalog. |
| BR-03 | `src/network/NetworkProxy.js` | getItem can use PMS HTTP or Android DBModule, governed by source settings. **New:** contract/evidence parity for both, no silent fallback to stale monetary authority. |
| BR-04 | `src/screens/SalesMain/Small/KeyPad.js` | 'Ürün Sil' checks `PERMISSION_CANCEL_ITEM`; 'Satıcı' opens seller modal; ara toplam checks offers then navigates to Payment. **New:** server authorization and full cancellation audit. |
| BR-05 | `src/screens/Payment/utils.js:179-230` | Observed payment types: credit card 0, cash 1, other 2, points 3, TomPay 5, Promni 7, veresiye 8, kredi 9, Hopi 10, HopiPay 13. **Unknown:** actual deployment-enabled methods, mapping and provider codes. |
| BR-06 | `src/screens/Payment/utils.js:590-815` | Remaining = total - spent; non-cash amount > remainder blocked, zero-total document special case; invalid/zero entered amount falls back to remainder; cash/other have change semantics. **New:** canonical integer minor units and explicit policy, not implicit float multiplication. |
| BR-07 | `src/screens/Payment/utils.js:690-735` | Product `param7` is used to block some payment types. Logic contains suspicious `type !== 8 || type !== 9` branch and mapping assumptions. **NEEDS CHARACTERIZATION/BUG REVIEW**, not literal replication. |
| BR-08 | `src/screens/Payment/utils.js:750-810` | Type switch routes card, cash, gift-card, TomPay, Promni, Hopi and others. A **type 11 / type 13** naming mismatch is visible for HopiPay. Confirm with fixtures before mapping. |
| BR-09 | `src/network/PosPayApi.js` | Payment start/status/cancel/end call observed legacy paths; status can recursively poll up to 100 attempts. **New:** never retry payment after unknown response; GET-only status recovery with idempotency/authority checks. |
| BR-10 | `src/network/FastPay.js`, `HopiPayApi.js` | Separate status/cancel flows with differing retry defaults. **New:** per-provider adapters, deterministic status and reversal evidence. |
| BR-11 | `src/network/OffersApi.js` | Transaction offers, line offers, payment offers and campaign points call different services; source also has native library fallback. **New:** signed server calculation and fixture parity for all discount combinations. |
| BR-12 | `src/network/ChequePoints.js`, `HopiPoints.js`, `PromniPoints.js` | Provision/spend/release calls exist for points and vouchers. **New:** durable reservation and compensation; provider contracts still OPEN. |
| BR-13 | `src/screens/Refund/index.js` | Controlled refund checks phone eligibility; OTP is required before return-to-sale; failure invokes release; optional rollback toggle is commented out. **New:** policy/permission and audit before exposing operation. |
| BR-14 | `src/network/Refund.js` | Manual return eligibility request is carried through service bus. Real states/error responses remain OPEN. |
| BR-15 | `src/screens/Reports/index.js` | X and Z trigger getDailyClosureReport('X'/'Z') and receipt print; also bank, Istanbulkart, TomPay variants. **New:** read-only preview distinct from irreversible fiscal closure. |
| BR-16 | `src/screens/OrderSalesDetail.js` | Transaction detail offers receipt QR, SMS, email, share and printing; back-home transitions exist. **New:** issued receipt authority and secure redacted sharing, no duplicate print inference. |
| BR-17 | `src/screens/EArchiveInvoice/index.js` | Invoice form depends on a configured amount threshold; VKN 10 / TCKN 11 digits validated; below threshold fields can be optional, above required. Observed source has commented defaults. **New:** authoritative current fiscal policy, no shipping an old hardcoded threshold. |
| BR-18 | `src/screens/CustomerOperations/CustomerAddScreen.js` | Multi-step customer name/contact/identity/address form; KVKK SMS flow conditionally appears via config and addCustomer service call. **New:** server-verified OTP, scoped consent and retention, not client-side random confirmation. |
| BR-19 | `src/network/EasyboService.js` | TomPay/EasyBO has init/get/release/commit/endOfDay flow; **New:** verified async state machine, no debit until real provider approval. |
| BR-20 | `src/screens/PriceLookup/index.js` | Barcode scanner and manual lookup share a focus/lookup path; **New:** handle double Enter, repeated scan, wrong terminal, provider missing without speculative catalog result. |
| BR-21 | `src/screens/Settings/Small/ProfiloSettings.js` | Pairing, unpairing, connection test UI exists. **New:** only certified SDK/device and validated scopes; never treat socket success as financial authorization. |

## LEG-013 | Product search modal result and guarded selection (OBSERVED vs PROPOSED)

- **Frozen source:** `mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/ProductSearchModal/index.js`. A modal with productName input, clear, manual search, spinner, list, item tap; server `getProduct` or native `getItemsByDescriptionLib` chosen by `useServicesOrLibraries`. The latter uses settings/URL/store/POS and local/PMS precedence. On tap `addItem(stock)` checks `stock.stockPrice[0].unitPrice > 0` and invokes `modal.data({...stockBarcode,...stockCard})`; otherwise sounds beep/warning. This is an **OBSERVED legacy callback**, not a vetted price/stock or fiscal authority. Legacy empty input warning says minimum 3 but code tests length >0, service catch logs without resetting loading, and item rendering reads `stockPrice[0]` without a guard. These edge cases must NOT be copied.
- **Safe modern slice (M1.32):** `CatalogPanel` mounts `InternalProductSearchDialog` **only when** a selected terminal is in the server-eligible set for the session/store. Explicit dialog open, manual typed catalog `GET` and previous optional local identity filtering/preview, dedicated dismiss and native Android back. Opening, closing, typing local filter or selecting an identity do not mutate cart/sale or make a charge. The inner panel remains a role/tenant/store/terminal-scoped typed no-store identity browser, and a closed dialog unmounts in-flight state. Session/token/role/baseURL/store/terminal changes, backgrounding, or stale old open/close callbacks invalidate the window. No legacy automatic priced callback, native SQLite/PMS fallback, e-fiscal or payment.
- **Acceptance P only:** a modern safe UI partial, not equivalent legacy priced selection. Callers, authorized official catalog+price, hardware IME/back/scanner, screen reader/large-text layouts, network error and staging/provider/device operator proof remain OPEN. [LEG-013 issue #79](https://github.com/kemallaydn/fac-pos-mobile/issues/79) is not completed by source-only tests.

## LEG-014 | Local autocomplete selection (OBSERVED vs PROPOSED)

- **Frozen observed source:** `mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/AutoCompleteModal/index.js`. `modal.data.options` is a list of `{id,item}`, `isDirectSelect` defaults false, `callback` receives the chosen ID. Legacy `onPress`: non-direct tap sets `selectedId`; confirm is disabled until `selectedId` exists; direct-select tap invokes callback then hides immediately; cancel hides. Local input filters by `item.toLowerCase().includes(inputValue)`. Source contains no explicit ArrowUp/ArrowDown/Enter listener or remote fetch; caller-side role, backend item authority, and actual hardware keyboard behavior remain UNVERIFIED. The one-sided lowercase comparison can miss mixed-case user input; do not reproduce that defect.
- **Proposed safe mobile slice (M1.31):** `InternalTerminalSearchPanel` already verifies authenticated merchant/store/terminal and performs an explicit identity-only `GET`, with no pricing or sellable-stock authority. Its **already fetched** search rows may now be filtered locally by description/SKU/barcode with Turkish-aware lowercase comparison and optional arrow-key focus + Enter or touch to reveal a **local, read-only identity preview**. Text filtering performs **zero network calls**. An old row press or key handler cannot select after local filter edit; a new server query, timeout/error, role/store/terminal/session change, or pagination remount retires the view. No callback to a basket or transaction is provided.
- **Acceptance still OPEN:** this is **partial modern UI**, not verified parity of legacy `AutoCompleteModal` callers, direct-select/confirm/cancel modal semantics or provider catalog. Actual Android hardware keyboard/IME/Touch target/TalkBack/tablet and authorized catalog staging tests are **NOT RUN**. [LEG-014 #80](https://github.com/kemallaydn/fac-pos-mobile/issues/80) remains open; no payment, price, stock or fiscal release.

## Legacy interface catalog (OBSERVED, NOT production API specification)

| Domain | Call names / source | Admission & negative cases to verify |
|---|---|---|
| Identity | `Login.js` legacy `getUser`, admin; `ConfigService.js` `getStoresMobile` | verified identity, store/terminal role, suspended accounts, revocation |
| Catalog | `NetworkProxy.js` `getItem`; `ProductsApi.js` `getItemsByProductDescription`; `Home/Small/index.js` `getItemCategories`, `getProductList` | stock/fiscal units, authorized price source, offline stale data |
| Campaign | `OffersApi.js` `GetTransactionOffers`, `GetPaymentOffers`, `GetInLineOffers`, `GetCampaignPoints` | precedence, loyalty provision, incompatible methods, taxes |
| Payment | `PosPayApi.js` `startPayment`, `getPaymentStatus`, `cancelPayment`, `endPayment` | uncertain charge, duplicate POST, reversal and settlement |
| Sale/TMS | `TransactionService.js` `beginTransaction`, `getDailyClosureReport`; `Logging.js` | separate payment-recording-fiscal-sync outcomes and immutable journals |
| Loyalty | `ChequePoints.js` `getBonusProvision` / `releaseBonusProvision`, `HopiPayApi.js`, `HopiPoints.js`, `PromniPoints.js` | reserve/capture/release/compensate, operator/merchant contracts |
| Customer | `ServiceBusApi.js` `addCustomer`, customer search; `CrmBrokerApi.js` | consent, pii minimization, secure identity proof |
| Refund | `Refund.js` manual return; `PosPayApi.js` cancelPayment | total/item capacity, original tender, tax/fiscal correction and escalation |
| Fiscal | `EArchiveService.js` number get/cancel; `EArchiveInvoice/index.js` | VKN/TCKN, current threshold, e-invoice and fiscal provider |
| Collections | `EasyboService.js` init/get/commit/release/endOfDay | third-party custody, race/reconnect, operator confirmation |

## Mandatory characterization fixture template

For every provider-facing task capture **sanitized** request/response pairs: accepted, rejected, pending, timeout, duplicate, lost-reply, expired auth, wrong tenant/store/terminal, app killed after request, and manual reconciliation. Record provider version, money currency/minor units, request and operation UUID, exact response enums, fixture provenance and reviewer sign-off. No PAN/CVV, credentials, PINs, PII, internal addresses or production tokens in repository.

## Never silently migrate defects

Untrusted legacy logs can expose payloads; raw HTTP legacy URLs must not be copied. All financial or fiscal operations stay disabled outside certified staging until published contracts, regulatory review, hardware checks, private evidence and independently approved runtime gates pass. Legacy branch stays read-only.
