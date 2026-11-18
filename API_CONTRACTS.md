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

## Shipped FAC POS backend HTTP contract (2026-11-18)

Authoritative source: `fac-pos-backend/src/main/resources/contracts/openapi/fac-pos-v1.yaml` at backend main commit `5cae4623`, merged PR #34. Only these routes exist:

| Endpoint | Authentication | Returned data | Explicit limitations |
|---|---|---|---|
| GET /api/v1/system/ping | Anonymous | `{status:"UP"}` | Process only, not merchant/terminal/payment ready |
| GET /api/v1/auth/me | Verified bearer, provisioned POS user | `{id,displayName}` | Does not provide login |
| GET /api/v1/auth/context | Verified bearer, provisioned POS user | `{userId,merchants:[{id,name,role,stores:[{id,code,name}]}]}` | Scoped active merchant/store discovery only; not terminal or sale permission |

A CASHIER/AUDITOR receives only stores from active same-merchant assignments. OWNER/MANAGER see their active tenant stores under the current provisional business role policy. A valid bearer without active POS user receives 403. No self-registration, password/token issuance, terminal activation, catalog, payment or refund HTTP route has been approved.

`PosApiClient.context` is a typed, runtime-validated reader; it never stores bearer tokens, issues permissions or turns context data into payment authorization.
