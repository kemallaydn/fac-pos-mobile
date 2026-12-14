## POS-ARCH-003 #327 | Exact filtered stock history response verification

Companion backend #304 adds `X-POS-Stock-History-Filter: exact-product-unit-v1` to successful authorized exact product/unit filtered GET responses (including empty pages). Mobile requires the exact marker independently on every filtered request before decoding the existing JSON body. Missing, unreadable, unknown or combined markers are INVALID_RESPONSE; no automatic retry, unfiltered fallback or trusted stock evidence. Unfiltered GET and HTTP error handling are unchanged. The marker is a versioned server contract, not proof of complete history or real stock. Backend #304 exact-head Verify and merge required before companion merge; matched deployment needed for filtered reads.

## LEG-017 | Independent OWNER category review preflight (pending backend #288)

The dormant `getInternalCategoryReviewReadiness` client uses one authenticated no-store GET `/api/v1/internal-category-proposals/{categoryId}/reviews/readiness?merchantId&storeId`. Exact dispatched merchant/store/category and only five response fields are accepted: merchantId, storeId, categoryId, canonical expectedVersion (0..999999999999), status REVIEW_ONLY_UNVERIFIED. No automatic retry, fallback or body. The coordinator still checks the selected history version and fresh OWNER context, then requires exact successful preflight immediately before native prepare. A denied or unavailable preflight, changed version or stale session must not create a new intent or dispatch a POST. Existing unresolved intents use original exact receipt GET only. Preflight is not a reservation or approval; the POST must recheck authorization and CAS. No UI/native activation. Backend #288 exact-head CI and merge required before companion merge.

## LEG-017 | Exact original OWNER review receipt recovery client

Companion backend [#287](https://github.com/kemallaydn/fac-pos-backend/pull/287) introduces `GET /api/v1/internal-category-proposals/{categoryId}/reviews/{requestId}?merchantId&storeId` under both existing default-OFF flags, original independent OWNER and exact store authorization. `getOwnInternalCategoryReviewReceipt` takes the original durable intent fields (scope, request UUID, canonical expectedVersion and decision) plus the current verified bearer. Sends one explicit no-store GET, no body, no mutation or fallback. Accepts HTTP 200 only, strict existing evidence shape, exact scope/request/decision and version+1, REVIEW_ONLY_UNVERIFIED, valid ISO timestamp. Verifies the dispatched snapshot even if the caller later edits input. HTTP 404, denial, offline, malformed evidence or timeout leave the intent unresolved; absence does not authorize resend. No journal observation or UI wiring here. Backend #287 must full CI SUCCESS and merge before mobile merge; native journal #393 and authenticated coordinator/device acceptance remain separate. Local tests NOT RUN.

## LEG-017 | Explicit OWNER review evidence submission client (not wired to UI)

Existing backend #253, merged a25bee424df0d04a8c6a08d2825423d2851e0de5, exposes gated `POST /api/v1/internal-category-proposals/{categoryId}/reviews` for independent server-authorized OWNER only. `submitInternalCategoryOwnerReview` sends exactly merchantId, storeId, caller-owned requestId, canonical expectedVersion (decimal string 0..999999999999) and decision READY_FOR_FURTHER_VERIFICATION or NEEDS_REVISION. Accepts 201/replayed=false or 200/replayed=true only, exact request/scope/version+1/decision and REVIEW_ONLY_UNVERIFIED receipt. Request uses no-store and hard deadline, no automatic resend. An uncertain result requires a future durable same-key reconciliation flow; no new ID or retry is generated here. No UI write action, category publication, approval, financial or production activation. Existing history GET stays unchanged. Exact-head CI required; local/native tests NOT RUN.

## LEG-102 | Cash funding detail (companion backend #273)

`GET /api/v1/reports/day-sales-with-refunds-and-cash` returns `{sales,refunds,cashFunding}` under the existing day-report feature gate and VIEW_REPORTS scope. Mobile verifies the exact same-snapshot sales/refund body and each currency/status cash row, exact integer minor-unit arithmetic, bounds, missing evidence counts and completed cash reconciliation. No automatic fallback on rejection. Existing GET remains unchanged. Explicit cash-detail report button uses the same stale-session/scope/date invalidation. Recorded received/change are not physical drawer balance or fiscal closure. Backend #273 must merge and pass exact-head CI before companion merge.

## POS-ARCH-003 M1.35 | Owner review history (GET-only mobile)

**Dependency:** backend [PR #253](https://github.com/kemallaydn/fac-pos-backend/pull/253), independently default-OFF `fac.pos.catalog.internal-category-review-enabled` AND existing category proposal flag. `GET /api/v1/internal-category-proposals/{categoryId}/reviews?merchantId&storeId&page&limit` requires verified OWNER/MANAGER with `MANAGE_CATALOG`. No-store. Backend returns `{merchantId,storeId,categoryId,categoryStatus:"PROPOSED_UNVERIFIED",page,limit,hasNext,reviews:[{requestId,merchantId,storeId,categoryId,version:"1",decision:"READY_FOR_FURTHER_VERIFICATION"|"NEEDS_REVISION",status:"REVIEW_ONLY_UNVERIFIED",recordedAt}]}`. Review entries can originate in a different same-merchant store, but must contain a valid UUID. Version is a canonical exact decimal-string max 1e12; no JS unsafe integer. Pagination 0..1000, limit 1..50, strict descending unique versions and request IDs; stale/concurrent pages can be refused rather than treated as a snapshot. Unknown/foreign feature 404, missing bearer 401, role denied 403, malformed 400; no approval, price, quantity, issued source, actor identity or payment property.

Mobile `listInternalCategoryOwnerReviews` is **read-only**; `InternalCategoryOwnerReviewHistoryPanel` only shows manual admin review evidence under manually loaded category proposal, never a real effective category or cashier catalog. No automatic POST, client-generated idempotency key, retry or finance features. Full backend #253 and this PR CI plus real Android/staging/authorized merchant/operator evidence are separate; backend epic #178, issuer #207, mobile #81/#327 stay OPEN.

## POS-ARCH-003 M1.34 | Manager-only UNVERIFIED category -> active products preview (2026-12-08)

**Backend dependency:** backend [PR #252](https://github.com/kemallaydn/fac-pos-backend/pull/252) introduces only default-OFF category history read `GET /api/v1/internal-category-proposals/{categoryId}/products?merchantId&storeId&page&limit`. Authenticated OWNER/MANAGER `MANAGE_CATALOG`, exact tenant/store before DB, active internal identity records only, 0..1000 page / 1..50 limit, no-store, `PROPOSED_UNVERIFIED`; no real published category or checkout contract. Expected response exactly `{merchantId,storeId,categoryId,status:'PROPOSED_UNVERIFIED',page,limit,hasNext,products:[{proposalId,originStoreId,productId,sku,description,status:'PROPOSED_UNVERIFIED'}]}`. An originStoreId may be a different valid merchant store, not untrusted cross-tenant metadata. Unknown/foreign category 404; missing bearer/role 401/403.

`PosApiClient.listInternalCategoryProposalProducts` is optional explicit no-store GET only, strictly rejecting foreign scope/category, bad page/UUID, duplicate proposal/product IDs, `APPROVED`, embedded price/tax/stock/sale data, invalid SKU/description/control chars. No retries or provider fallback. `InternalCategoryProposalProductPanel` is admin-only after manual loading of a category PROPOSAL; manual read 20/page, stale/bearer A→B→A, role/store/url/category/unmount/background guards, no automatic N+1 queries and no cart, inventory or financial actions. Backend #252 must first pass exact-head Java25/PostgreSQL16 CI and merge to main, then mobile exact-head JavaScript TypeScript/ESLint/Jest/HTTPS and Source Contracts CI green before mobile merge. Neither repo CI certifies real Android, merchant/provider, category approval or sale legality. LEG-017 mobile #81/backend #178/issuer #207 remain OPEN.

## POS-ARCH-003 M1.33 | Manager-only UNVERIFIED product-category link history (2026-12-08)

Existing backend default-OFF `fac.pos.catalog.internal-category-proposal-enabled` defines authenticated OWNER/MANAGER `GET /api/v1/internal-category-proposals/products/{productId}?merchantId&storeId&page&limit`. Backend `InternalCategoryProposalReadController` verifies exact merchant/store role via `MANAGE_CATALOG`, bounds page 0..1000 and limit 1..50, returns no-store `{merchantId,storeId,productId,page,limit,hasNext,assignments:[{id,merchantId,originStoreId,productId,categoryId,status:'PROPOSED_UNVERIFIED'}]}`. Product-category proposals are merchant-wide historical drafts, including other valid originStoreId values, **not published product categories**. HTTP disabled feature, tenant/role denial, stale page or unknown source is not evidence of live taxonomy.

Mobile `createPosApiClient.listInternalProductCategoryProposalHistory` is explicit GET only, with strict allowlisted path/typed DTO, UUID/product/merchant/store/page/limit matching, duplicate assignment ID or category rejection, unexpected fields, status and financial-field fail-closed checks; no implicit retry. The manager-only `InternalProductCategoryHistoryPanel` only mounts under the existing authorized selected-product admin context, manual read with pages of 20, local filtering of already fetched associations, and scope/session/lifecycle cancellation. The **cashier category browse / product listing by approved category does NOT exist** in this slice. No price/stock/quote/receipt/PSP/fiscal/production flag enabled. Exact PR-head JavaScript/Jest + Source Contracts CI required; physical Android/provider/merchant device E2E NOT RUN. LEG-017 #81 remains OPEN.

## POS-ARCH-003 M1.29 | Proposed unverified rational unit conversion candidate reads (2026-12-08)

**Backend PR #251 PENDING until exact-head full Java25/PostgreSQL16 CI SUCCESS and backend merge.** Default OFF `fac.pos.catalog.internal-unit-conversion-proposal-enabled`. `GET /api/v1/internal-unit-conversion-proposals?merchantId&storeId&page&limit` for privileged current OWNER/MANAGER MANAGE_CATALOG, authorized before merchant-scoped database read; bounded page 0..1000 and limit 1..50, exact response `merchantId,storeId,page,limit,hasNext,candidates`. `GET /api/v1/internal-unit-conversion-proposals/{id}?merchantId&storeId` for exact candidate. Missing/foreign/disabled 404, invalid 400, unauthenticated 401, unauthorized 403, no-store. Each candidate exact `id,merchantId,originStoreId,lowerUnitId,upperUnitId,numerator,denominator,status=PROPOSED_UNVERIFIED`. `numerator` and `denominator` are canonical decimal **strings** 1..1e12, reduced exact rationals; ordered lower/upper UUIDs are database identity not a directed conversion permission. No approved measurement, unit conversion, stock, scale, price, sale, tax, quote, reserve, fiscal or payment authority.

`PosApiClient.listInternalUnitConversionProposals` and `getInternalUnitConversionProposal` are voluntary no-store GET only, strict response field/scope/candidate decoder; native/basket/price/available quantity unaffected. Never auto retry or substitute ERP/PMS. Jest and Node24 synthetic transport tests are **NOT live backend, staging or device evidence**. Backend #251 green+merged FIRST, then both exact-head mobile CI workflows and reviewed SHA-locked squash. Production remains OFF.

## POS-ARCH-003 M1.26 | Proposed UNVERIFIED count observation delta contract (2026-12-07)

**Merged backend #248** (full Java25/PostgreSQL16 Verify SUCCESS; backend main `5604cd921a77aa824fe1932b3c08c604509a42ce`) exact OpenAPI path `GET /api/v1/internal-stock-count-proposals/compare?merchantId&storeId&fromId&toId`. Existing feature flag `fac.pos.inventory.stock-count-proposal-enabled` default OFF. JWT OWNER/MANAGER MANAGE_CATALOG restricted by exact merchant/store **before** two V47 observations are loaded; both must share same merchant/store/product/UNAPPROVED proposed unit. Distinct UUIDs required. Signed `deltaCountAtoms` equals `toCountAtoms-fromCountAtoms`, between -1e12 and +1e12. Only 10 fields including `status: COMPARISON_ONLY_UNVERIFIED`, no-store and 400/401/403/404 denial. No live stock ledger, stock balances, availability, price, tax, reserve, approval, sale or payment.

New `createPosApiClient.compareInternalStockObservations` is explicit, read-only and not connected to Kasa/inventory UI. Strict response decoder validates exact original request scope and arithmetic; untrusted/fabricated value or extra financial fields causes INVALID_RESPONSE. Jest and Node24 *synthetic HTTP transport* tests cover expected GET, forbidden/feature-off/malformed/network and no retry. These are not live backend, device, unit calibration, certified fiscal, or production evidence. Backend #248 full CI and merge must precede mobile merge; both exact-head mobile CI workflows must also be green.

## POS-ARCH-003 M1.23 | Optional INTERNAL terminal-scoped search (2026-12-07)

**Merged backend PR #247** (backend issue #178; mobile #327): `GET /api/v1/internal-catalog/items/search` on default-OFF internal catalog master. Verified bearer, merchantId/storeId/terminalId UUIDs, printable trimmed query 2..64 characters and bounded page 0..1000 / limit 1..20. Backend must require current SELL scope and trusted terminal before active merchant-only literal SKU/description substring or exact barcode alias lookup. Response is identity-only `{merchantId,storeId,page,limit,hasNext,products:[{id,sku,description,barcodes}]}`; no price, KDV, stock, reserved quantity, approved units or category, quote, sale or provider routing. `Cache-Control: no-store`; 400/401/403/404 errors fail closed.

Mobile `createPosApiClient.searchInternalCatalog` is an **opt-in read-only client method** with same strict decoder as manager product-list response and separate terminal/scope admission. It is NOT wired to Kasa/Fiyat Gör or a money-capable route and never retries/falls back to legacy PMS. New Jest + Node24 synthetic-transport tests cover exact GET, typed unpriced page, malformed scope/pagination and denied responses. Synthetic HTTP transport is not live backend, physical trusted terminal, Android/staging/provider acceptance. Backend #247 must first merge only after exact-head full CI SUCCESS, then mobile must separately pass BOTH exact-head workflows before merge. Feature stays OFF.

## POS-ARCH-003 M1.22 | Strict INTERNAL exact-barcode identity client (2026-12-07)

**Source contract**: fac-pos-backend OpenAPI `src/main/resources/contracts/openapi/fac-pos-v1.yaml` at merged backend main `ad5b3ab191b6454c8f55bb7c972faa0af84437e7` (backend #245 feature, #246 synthetic-JWT/PostgreSQL regression). `GET /api/v1/internal-catalog/items/lookup`, bearerAuth and mandatory merchantId/storeId/terminalId UUID + exact barcode (ASCII 1..64, including leading zeros); backend conditional flag `fac.pos.catalog.internal-master-enabled` default OFF. Successful response is exactly `{status: FOUND|NOT_FOUND, item: {barcode, stockCode, description}|null}` with `Cache-Control: no-store`; authorization requires current independently trusted active terminal plus operator/merchant/store/SELL scope. Terminal UUID itself is not proof of physical ownership.

Mobile's new opt-in `createPosApiClient.lookupInternalCatalog` is isolated from existing PMS `lookupCatalog`, Kasa and Fiyat Gör. `tests/pos-internal-catalog-contract.test.mjs` runs in **both Source Contracts and JavaScript** workflows and exercises the actual production HTTP client using **synthetic transport responses**, not a live backend, physical terminal or provider. It verifies exact four selectors and bearer/no-store GET, leading-zero FOUND, explicit NOT_FOUND, rejected UNKNOWN/foreign barcode/financial or extra response fields, invalid input, denied/feature-off/network and NO implicit retries/fallbacks. Separately, existing Jest strict-client tests and backend full Java25/PostgreSQL16 CI exercise their respective boundaries. No approved product price, VAT, stock, published units, quote, payment, fiscal state or production activation is implied; external staging and physical device are NOT RUN.

# Mobile API contracts — migration baseline

## POS-INT-005

Eight existing ping/identity/recovery/HOLD operations are pinned from backend `f8b7175b9b76a3beba8c38b870289180890c71c6` OpenAPI, including exact parameters, bearer requirements, response schemas and no-body contract. Actual client/coordinator HTTPS tests use authored SAMPLE responses validated against that snapshot; no backend execution or production activation is implied. Lost HOLD response recovers the original persisted request with GET only. A read-only staging smoke is supplied but real staging is unexecuted. See docs/POS_INT_005_HTTPS_CONTRACT.md.

## POS-MOB-052
No new HTTP route. Pure financial projections mirror backend SaleCancellationPolicy, RefundLedger, FiscalReceiptIntent and RefundFollowupIntent at f8b7175b. Quote/scope/UUID/digest/evidence fields are structural associations, not independent payment proof. Archived ITEM allocation is preserved without recomputing tax; uncertain/duplicate receipt state never grants another issue or print. Runtime provider/fiscal actions remain unavailable.

## POS-MOB-051
No new backend/provider endpoint. Isolated device ports are UNAVAILABLE; legacy response projections only characterize read-only patterns and always carry financialAuthority NONE, HOLD, retryAllowed false. Backend LegacyStatusInterpreter and ProviderStatusAttestation remain the semantic and trust references. Mobile patterns cannot become CAPTURED/DECLINED/RECORDED evidence without the independently verified provider binding.

## POS-MOB-050
No new route. Unregistered durable recovery outbox admits only existing `GET /api/v1/sale-recovery/status` and exact `GET /api/v1/sale-recovery/review-requests/{requestId}`, after fresh context/role checks. Stable original operation identity, scoped native lease CAS and bounded GET-only retries; unknown/foreign/404 status never establishes no-payment or releases a recovery journal. Actual recording/sync mutation receiver remains unpublished and is not dispatched.

## POS-MOB-047
No new backend route. The opted-in Android debug UI composes existing context, reconciliation/evidence GETs, single HOLD request POST and exact request status GET. Final submit requires an unchanged full evidence preview, durable native request identity and fresh OWNER context. A POST receipt never observes the journal; exact own-request GET does. Default/release builds keep the read-only recovery flow. No payment, case-resolution or provider capability is added.

## POS-MOB-046
No new route. Staged native journal pending/prepare/observe port composes POS-MOB-043; exact UUID target and literal observation acknowledgement required. Package not registered; existing runtime remains read-only.

## POS-MOB-045
Read-only HOLD request preview reuses authenticated context, exact case and evidence GETs and local pending-only native bridge. Checks immutable evidence and local recovery before/after network reads. Preview verification is not submission, approval or payment authority.

## POS-MOB-044
Explicit read-only restart inspection via GET /api/v1/auth/context and exact GET /api/v1/sale-recovery/review-requests/{requestId}. All scope/ownRequest/evidence verified. No local observation or submission; native bridge exposes pending only.

## POS-MOB-043
Coordinates existing POS-BE-060–061 routes only: fresh context, exact OPEN case and evidence page, persisted request UUID before one POST; explicit exact GET with ownRequest=true and matching evidence before local observation. No new endpoint, financial authority or automatic retry.

## POS-MOB-042 (backend #87)
POST /api/v1/sale-recovery/review-requests/{requestId}/submit: exact five scope UUIDs plus evidenceId query, no body, no-store. Strict echoed request/evidence/scope, expiresAt and duplicate. Transport only, no caller, no retry. Native identity journal is not financial authority.

## POS-MOB-041 (backend #87)
GET /api/v1/sale-recovery/review-requests and GET /api/v1/sale-recovery/review-requests/{requestId}: exact five scoped UUIDs, OWNER-only backend authorization, bounded page/limit on history, no-store. Local states PENDING, EXPIRED, HOLD_APPROVED, REJECTED never establish financial outcome. No mutation or release.

## POS-MOB-040 (backend #84 dependency)

GET `/api/v1/sale-recovery/evidence` with merchantId/storeId/terminalId/clientTransactionId/caseId/page/limit; OWNER, exact previously queried OPEN case, strict response including HOLD-only entries and archived timestamps. No raw proof, mutation, release or provider inquiry. Pagination is live; no snapshot guarantee.

## POS-MOB-039 staged backend #81

GET `/api/v1/sale-recovery/reconciliation` exact merchant/store/terminal/client transaction UUIDs from verified sale result; separate explicit read of OPEN case UUID, reason and time. No release or provider authority. 404 does not prove resolved. Strict decoder rejects foreign scope and unexpected fields.

## POS-MOB-037 scoped local query

Reuses GET `/api/v1/auth/context`, `/api/v1/terminals/eligible`, and backend #80 `/api/v1/sale-recovery/status`. Fresh verified actor/store/role and eligible terminal precede native exact-scope match. Only matching V2 ID is transmitted; no unbound fallback or native mutation. No payment authority.

## POS-MOB-035 staged backend #80

GET `/api/v1/sale-recovery/status` merchantId/storeId/terminalId/clientTransactionId. OWNER/MANAGER + VIEW_REPORTS, default-off. Exact scope and five boolean journal-presence flags; no outcome or provider evidence. Manual verified server IDs only; old local sale journal remains unbound, never auto-transmitted.

## POS-MOB-031 staged backend #79

GET `/api/v1/financial-actions/history` merchantId/storeId/page/limit returns scoped page of requestId/kind/requestedAt/state. Local metadata only, explicit status GET to verify. No payment or mutation.

## POS-MOB-030 staged backend #78

GET `/api/v1/financial-actions/pending/{requestId}/status` with exact scoped IDs and verified bearer; four-state local journal response. No automatic retry, write or claim of refund/payment completion.

## POS-MOB-029 staged backend #77

GET `/api/v1/financial-actions/pending/{requestId}` and POST same path `/reject` with merchantId/storeId and verified bearer; exact archived line preview and negative decision receipt. No approval, money movement or automatic retries. Both backend flags default-off. See `docs/POS_MOB_029_FINANCIAL_DECISION.md`.


## POS-MOB-028 staged backend #76

GET `/api/v1/financial-actions/pending?merchantId=UUID&storeId=UUID&page=0&limit=20`; OWNER + REFUND, default-off, exact decimal previews and five-minute lifetime; no decision or mutation. See `docs/POS_MOB_028_FINANCIAL_REVIEW.md`.


## POS-MOB-027 staged backend #73

GET `/api/v1/reports/day-sales-with-refunds` with same scoped query and bearer; `{sales, refunds}` exact decimal strings, original reservation-day cohort. No fallback to gross-only response or fabricated zero refunds. See `docs/POS_MOB_027_REFUND_REPORT.md`.


## POS-MOB-026 staged backend #66

GET `/api/v1/reports/day-sales?merchantId=UUID&storeId=UUID&day=YYYY-MM-DD`, verified bearer, VIEW_REPORTS, default/production OFF. Explicit Istanbul reservation-day basis, canonical nonnegative 64-bit decimal strings for amounts/unbound count. No fiscal close or bank settlement. See `docs/POS_MOB_026_DAY_SALES_REPORT.md`.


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

## POS-MOB-004B staged admission, not live production

After Backend PR #36 merges and staging is explicitly approved, POST /api/v1/auth/password-login accepts pre-provisioned EMAIL/password over HTTPS and returns `{accessToken,accessTokenExpiresAt,user:{id,displayName}}` only (no refresh token). POST /api/v1/auth/logout revokes the verified bearer session and refresh family (204). Identity Login broad web endpoints remain OFF. Login returns 503 when disabled (including production), 401 for invalid credentials or unprovisioned POS identity. GET /api/v1/auth/context remains the only source of allowed merchant/store selections; it is NOT terminal authorization. The mobile client does not generate any provider or sales request.

## POS-BE-013 shared staging login throttling (2026-11-19)

The shipped backend password-login endpoint may return **429** after 8 account or 30 servlet remote-socket source attempts per 60 seconds. The server uses a shared PostgreSQL16 atomic limiter and HMAC-only fingerprints. **503** now covers staging feature OFF, invalid/missing HMAC key or failed DB admission; clients must not infer the precise cause. HTTP **401** continues to mean generic rejected credentials/provisioning. Mobile emits only generic Turkish UI guidance for these codes, never an account existence claim. No automated retry or persistent token/credentials added. Production login remains explicitly disabled.


## POS-MOB-005 read-only catalog identity (2026-11-21)

Shipped backend fac-pos-backend PR #41: `GET /api/v1/catalog/items/lookup` with verified JWT, merchant/store/terminal UUID selectors and barcode. Returns {status: FOUND|NOT_FOUND|UNKNOWN, item: {barcode, stockCode, description}|null}; no authorized price, VAT, stock count, cart totals or payment. Untrusted terminal/membership is rejected before PMS. The mobile strict client refuses unknown fields and malformed items. The local quantity list is not a sale.


## POS-MOB-006 authorized terminal picker (2026-11-21)

`GET /api/v1/terminals/eligible?merchantId=UUID&storeId=UUID` with verified bearer returns `{terminals:[{id:UUID,code:string}]}` and no credentials. User must have active SELL store permission; server filters ACTIVE terminals through full trusted activation/key/expiry checks. Empty list never implies sale readiness; changing terminal invalidates nonmonetary draft. Backend POS-BE-016 PR #42 merged.


## POS-MOB-008 server identity-only drafts (2026-11-21)

Backend POS-BE-018: POST /api/v1/identity-drafts (server generates UUID), PUT /api/v1/identity-drafts/{id} (expectedVersion optimistic CAS), GET /api/v1/identity-drafts/{id}, GET /api/v1/identity-drafts/recent (scoped latest saved draft). Requires verified JWT, active trusted terminal and original author. Response status is UNPRICED; item lines only barcode, stockCode, description, quantity. Money and payment data are rejected. No automatic retries after unknown network outcomes.

## POS-MOB-023 / POS-BE-023 (staged)

Existing own draft history GET retains its original response shape. Send optional paired `beforeUpdatedAt` and `beforeDraftId` from the last row, with the existing bearer, merchant/store/terminal and limit. Exclusive descending timestamp+UUID; empty page is valid. Reject a repeated/newer/out-of-order page; never assume an older server implements the cursor. Not a snapshot; refresh for concurrent changes. Backend PR #50 must be deployed before older-page use. No financial authority.

## POS-MOB-025 / POS-BE-027 (staged)
GET /api/v1/reconciliation/open-cases?merchantId&storeId&page&limit returns {merchantId,storeId,page,hasNext,entries:[{caseId,reason,status:OPEN,openedAt}]}. Current VIEW_REPORTS required, default-off/production-off. Strict metadata, no payment, provider ID, or resolution. Backend PR #54 must deploy first.
