# Mobile API contracts — migration baseline

The legacy app calls services under src/network. Endpoints below are observed; any new /api/v1 mapping must be approved with fac-pos-backend.

| Feature | Source | Request | Status check |
|---|---|---|---|
| Sign in | Login.js | getUser with requestHeader, code, password | responseHeader.status.successful |
| Barcode item | NetworkProxy.js | getItem with requestHeader/barcode | item.stock hierarchy |
| Product text search | ProductsApi.js | getItemsByProductDescription | OPEN |
| Offers | OffersApi.js | GetTransactionOffers/GetPaymentOffers/GetInLineOffers/GetCampaignPoints | updatedTransactionInfo, provider statuses |
| Transaction journal | Logging.js | TMS beginTransaction (remote or native SDK) | responseHeader.status.code=TMS_0000 |
| Pay provider | PosPayApi.js | startPayment/getPaymentStatus/cancelPayment/endPayment | responseHeader.responseStatus.successful, processStatus |
| Stores | ConfigService.js | getStoresMobile | responseHeader.errorCode=SUCCESSFUL |
| Daily closing | TransactionService.js | getDailyClosureReport | dailyClosureReports/receipts sample |
| E-archive | EArchiveService.js | invoice numbering / cancel | provider-specific; OPEN |

Rules:
1. Keep provider-specific DTO mapping inside integrations/legacy, never throughout UI components.
2. New client gets generated versioned types from OpenAPI once fac-pos-backend publishes the spec.
3. Fixtures must be sanitized and marked SAMPLE; no secrets or real customer/terminal data.
4. Record every endpoint's URL path (not live host), method, content-type, request headers, request/response, error variants and owner in contract inventory.
5. Never return a fabricated successful response for unimplemented provider flows.
