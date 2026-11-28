# Legacy routes, modals, network and native source inventory

Reference: `mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718`. Paths below are **actual repository files/directories observed**, not a claim that every code branch is enabled. Every module must receive call-site, role, menu, error, async/rollback and regression review via `LEG-###`.

## Main app routes (source `App.js`)

Login, Home, OrderSalesDetail, SalesMain, Payment, GiftCardPaymentScreen, Settings, PriceLookup, RefundOperations, OtherOperations, CustomerOperations, CustomerAddScreen, AdvanceWithdrawal, Collections, HadiOperations, CollectionsOtherOperations, Reports, Web, WebPayment, Refund, EArchiveInvoice, ProfiloSettings, OtherSettings.

Home/SalesMain/Payment/Settings/WebPayment use Small/Tablet variants; AdvanceWithdrawal currently has a Tablet variant. Routes may be connected conditionally; inspect runtime menus and configuration to assess reachability.

## Global modal catalog (`src/modal-components/*/index.js`)

AddCustomerModal; AdminPermissionModal; AmountModal; AutoCompleteModal; CampaignModal; CustomerSearchByPasswordModal; CustomerSearchModal; ErrorModal; HopiCustomerSearchModal; HopiPayPaymentModal; LoadingModal; PasswordModal; PaymentCampaignModal; PaymentFormModal; PleaseWaitModal; ProductSearchModal; RefundInfoModal; RefundModal; SellerSearchModal; TomKrediCustomerSearchModal; TomPayPointsModal; TomPayVerCustomerSearchModal; WarningModal; WeightModal.

For each modal inspect caller, cancel path, focus/key events, visible retry and store/actor scope, not just the component source.

## Network/domain modules (`src/network`)

Auth.js; BasicApi.js; ChequePoints.js; ConfigService.js; CrmBrokerApi.js; CrmBrokerUtil.js; EArchiveService.js; EasyboService.js; FastPay.js; HopiPayApi.js; HopiPoints.js; Logging.js; Login.js; NesUtil.js; NetworkProxy.js; OffersApi.js; OnlineApi.js; PaymentApi.js; PosPayApi.js; ProductsApi.js; PromniPoints.js; Refund.js; RoleManagementUtil.js; SellerAuth.js; SellersApi.js; ServiceBusApi.js; TransactionService.js; Utils.js; paymentUtils.js.

Exact contract behavior is inventoried in [BEHAVIOR_AND_CONTRACTS.md](BEHAVIOR_AND_CONTRACTS.md). Network wrappers can be unused, unsafe or incomplete; source filenames are evidence of integration surface only.

## Native compatibility and external review

Observed Android ReactPackage/bridge families include TechPosBridge, ProfiloModule, SoftPosModule, DBModule, TRXModule, CampaignModule, LookupModule, Log/UserService and Tardis receipt printing (see `docs/LEGACY_DEVICE_SDK_MATRIX.md`). Licenses, Java/Kotlin API, ABI, firmware, permission, cryptographic trust, printer model and actual bank authorization must be verified. No binary reuse without explicit separate approval.

## Unmapped/off-road files and mandatory extra sweep

`src/screens/PaycoreTest.js`, `src/screens/Verification/index.js`, `src/screens/Web/index.js`, `src/screens/OrderSalesDetail.js`; Redux actions/reducers, `src/constants/userRightCode.js`, `src/i18n/tr.js`, `src/utils/payment`, `src/components/Camera/OTP` need line-by-line characterization. These are **traceability leads**, not assumptions that a corresponding production action is available. Before any row is closed, search the complete pinned source for its menu and API caller and confirm all exposed flags/variants.
