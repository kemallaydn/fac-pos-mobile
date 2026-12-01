# POS-ARCH-003 | One POS mobile experience, multiple backend data sources

**Decision date:** 2026-12-01 | **Product direction: ACCEPTED** | **Mobile/API interaction design: PROPOSED** | **Runtime multi-source support: NOT IMPLEMENTED**

Implementation work remains OPEN as [mobile epic #327](https://github.com/kemallaydn/fac-pos-mobile/issues/327) and [backend epic #178](https://github.com/kemallaydn/fac-pos-backend/issues/178). This document is not a runtime completion claim.

Companion to [canonical backend ADR](https://github.com/kemallaydn/fac-pos-backend/blob/main/docs/POS_ARCH_003_MULTI_SOURCE_CATALOG_PRICING_INVENTORY.md), [backend issue #176](https://github.com/kemallaydn/fac-pos-backend/issues/176) and [mobile issue #325](https://github.com/kemallaydn/fac-pos-mobile/issues/325). This is the durable scope for work on `fac-pos-mobile` and does **not** enable payments or make PMS contracts approved.

## 1. Approved product decision

**FAC POS Mobile uses the same screen, typed FAC POS backend client and safety model for every merchant.** The backend supports three server-configured modes:
- **INTERNAL:** backend/its PostgreSQL owns product identity, approved units, prices, taxes and store inventory; no third-party PMS needed.
- **EXTERNAL:** a merchant's existing ERP/PMS is authoritative for configured capabilities through a backend adapter, not a direct app integration.
- **HYBRID:** catalog, unit, price and stock authorities may differ **only by an approved explicit merchant/store/capability policy**. The backend resolves authoritative values and validates cross-system product mappings.

The mobile app **never connects to external ERP/PMS directly**, never stores provider credentials, never decides which system is the price/stock authority and never chooses the fastest/available provider on the cash register. **Mode affects backend routing, not a fork of Kasa.**

~~~text
             FAC POS Mobile (one app, same screens)
                          |
            Authenticated/versioned FAC POS API
                          |
                    FAC POS Backend
                          |
          versioned merchant/store/capability policy
                    /             \
       INTERNAL PostgreSQL      EXTERNAL ERP/PMS adapter
                    \             /
            HYBRID only when compatible,
                audited and authorized
~~~

## 2. Current shipped mobile boundary (do not misrepresent)

Existing `PosApiClient`, `CatalogPanel`, `PriceLookupPanel`, `CatalogDraftLine` and cashier screens support **authorized identity-only barcode lookup and an unpriced draft**. UI explicitly says payment and amounts unavailable. Terminal candidate list and read callbacks are session/store/epoch guarded. None of that is a trusted current price, inventory hold, signed sale quote, payment, fiscal receipt or a live provider contract.

A normal store with no external ERP is a **target capability**, not a current fully functional priced store. The new ADR is documentation-only: no new mobile API client, request, menu, SDK, navigation or provider selector is implemented.

## 3. One backend contract, clear UI states

The exact endpoint/DTO names below are **PROPOSED** and must be independently reviewed/versioned by backend before mobile implementation. No UI may guess an error from HTTP 200 or fabricate money because product identity exists.

| Backend meaning | Single mobile UX in all modes | Safety |
| --- | --- | --- |
| `IDENTITY_FOUND` | Show description/barcode and **unpriced** draft entry | Does not enable totals/checkout |
| `IDENTITY_NOT_FOUND` | Explicit missing barcode, allow correction | Distinct from timeout/unknown |
| `SOURCE_UNAVAILABLE` / `UNKNOWN` | Store/provider cannot confirm; show retry of **read-only** lookup where allowed | No silent internal fallback, no zero price |
| `PRICE_UNVERIFIED` / `QUOTE_EXPIRED` | Display quote unavailable/expired, refresh only via authorized backend call | Never render a previous number as current |
| `INVENTORY_UNAVAILABLE` / `RESERVATION_UNKNOWN` | Safe HOLD/pending state with instructions | No second reservation/charge on uncertainty |
| `QUOTE_VALID` (future) | Show server-provided minor-unit money, currency, tax, quantity, discount evidence and expiry | Never recalculate price/tax in JS; verify quote scope/version |
| `SALE_PAYMENT_UNKNOWN` | Dedicated reconciliation/status screen | No second payment or stock decrement |

A source/provenance label can appear in an **authorized owner/admin diagnostics view** (e.g., "Dahili veri" / "ERP bağlantılı"). It must not imply an ERP provider's independent certification and must not reveal provider secrets, operational IDs or credentials. Default cashier actions focus on product/barcode, line quantity, safe pricing status and offline/unknown handling, not toggling providers.

## 4. Screen ownership and routes (incremental, not shipped)

| Screen / role | Mobile responsibility | Backend authority |
| --- | --- | --- |
| Kasa (phone/tablet) | Fast barcode input, consistent single basket, per-line identity, eligible terminal selection, safe totals/status only when verified | Product mappings, all price/tax/unit/availability/quote/hold/commit decisions |
| Fiyat Gör | Read-only lookup, clear unavailable vs not-found vs verified-price states | Current approved price policy and evidence; no payable amount without approved quote contract |
| Ürün Yönetimi (future privileged admin) | Product/barcode/category/unit/price/stock screens for INTERNAL merchants, validation/display only | Scoped CRUD, pricebook and stock ledger with RBAC, history, concurrency |
| Entegrasyon Ayarları (future privileged admin) | Show effective INTERNAL/EXTERNAL/HYBRID plan, capability/health and policy change request | Authorized policy version, server-side validation, audit, provider credentials, activation gates |
| Taslaklar ve raporlar | Existing identity-only drafts; future verified quote details with separate line ordinal | Backend-issued quote and immutable snapshot, not barcode-only dedup in money flows |

Do **not** replace or duplicate current Kasa phone/tablet screens. Existing RN CLI/TypeScript, design-system tokens, a11y 56dp targets, scanner focus guards and session/terminal epoch fences remain shared.

## 5. Frontend boundary and local data

### API and application layers
- One versioned FAC POS backend client (`src/infrastructure/http/PosApiClient.ts`) and small feature-specific use cases, never a browser/PMS URL or direct vendor access from JS.
- Server owns `merchantId`, `storeId`, `terminalId` verification, effective `sourcePolicyVersion`, canonical product crosswalk and monetary scope. Mobile-provided IDs never grant tenant/store/provider rights.
- When backend publishes a contract, typed views distinguish provisional identity from approved immutable quote: `UnpricedCatalogIdentity` vs `VerifiedQuoteView` (conceptual types, **not actual exported types**).
- Maintain the provider/source-policy version and backend-issued quote ID/expiry only as opaque values. If the actor changes store/session/terminal, invalidates quote, edits quantity or source policy changes, **clear payable action** and require new backend verification.
- Mobile may format approved money **using explicitly supplied currency/scale**, but cannot calculate tax, apply price fallback, convert KG/G or infer stock from prior scans. Never trust local `quantity` as monetary allocation evidence.

### Offline and scan behavior
- Offline/no reachable backend: identity-only draft is allowed only under existing storage/scope rules; **no offline price/stock/checkout authorization by default**.
- Hardware scanner input remains an input mechanism, not a provider/financial authority. No implicit product match, weight or price decoding from 13-digit barcode until approved backend/unit contract and real device tests.
- Native callbacks and asynchronous results must be scoped to the current session/store/terminal/input intent; retained old A→B→A callbacks and stale provider results may not update new cashier context.
- Stock reservation/payment IDs and outbox must be durable and idempotent where later implemented. Pending/UNKNOWN never replays a non-repeatable charge.

## 6. No-fallback and fail-closed examples

1. EXTERNAL price authority times out, INTERNAL product identity exists: show product identity and **"Fiyat doğrulanamadı"**. Do not pick an old internal price, show zero or enable payment.
2. HYBRID external product identifier maps to wrong internal unit or merchant: show a scoped error/UNKNOWN, **do not** blend amounts from unrelated products.
3. Backend returns a previously valid quote but policy revision, store or unit changed: quote is stale, disable checkout; request a new backend-issued quote.
4. User switches store while lookup is pending: previous identity/quote/stock view cannot render into the new store; no direct provider call.
5. Uncertain stock hold or PSP timeout: show HOLD and status inquiry, never assume failed and automatically resubmit a charge.

The mobile application must not mask source problems by retrying write commands without idempotency and an approved reconciliation contract.

## 7. Phased mobile implementation roadmap

| Phase | Work | Gate |
| --- | --- | --- |
| M0: architecture | This document, backend ADR, issues, handoff and linked plans | Documentation PR exact-head CI; no runtime changes |
| M1: typed read contracts | Recognize backend versioned identity/source-unavailable statuses; keep current read-only panels compatible | OpenAPI/typed contract snapshots and TS/Jest/source checks |
| M2: internal master-data UI | Privileged, accessible product/barcode/unit/price/stock administration for INTERNAL store via *backend* only | Backend B1 admin APIs, role/tenant tests; real UX/accessibility acceptance |
| M3: priced checkout presentation | Approved backend-issued quote display, item ordinals, currency/units/tax and quote expiry, safe HOLD, disabled until verified | Backend B2 immutable quote/reservation contracts, Android/HID/a11y E2E |
| M4: source awareness | Admin view of effective per-capability INTERNAL/EXTERNAL/HYBRID source and health; no local provider overrides | Backend B3 versioned source policy and audit/RBAC |
| M5: external/hybrid scenarios | Same Kasa works for 3 modes; explicit availability and no-fallback UI, safe quote refresh | Backend B4/B5 approved adapter, fixtures, crosswalk and failure-mode E2E |
| M6: release and device checks | Real phone/tablet market profiles, HID scanner/scale/IME, TalkBack/200% font, provider staging, TMS/PSP/fiscal | Hardware, security and business sign-off; default-off financial features until accepted |

**Order of delivery:** B1 internal backend first, then companion M2 admin screens; B2 verified quote before M3 payable UI; B3/B4/B5 enable M4/M5. Screens can be mocked safely for design only but cannot display mock amounts as real readiness.

## 8. Test and release acceptance matrix

- Same Kasa scanner/quantity/terminal UX for INTERNAL-only store, EXTERNAL store and permitted HYBRID setup; no direct ERP request in mobile source.
- Backend-provided provenance/version and quote invalidation on store/account/terminal/price/stock/policy changes, including A→B→A.
- Missing external provider, timeout, malformed quote, expired/missing price, unverified inventory, mixed currency/unit and unmatched barcode: explicit safe unavailable/UNKNOWN, **never fallback or enable pay**.
- Preserve two same-barcode quote rows with different authorized tax/price evidence; keep ordinal identity separate from identity-only basket dedup.
- Rapid scanner Enter, double-tap, 80-item basket, orientation, 360/768/1280dp layouts, software keyboard overlay, TalkBack, 200% font and no unauthorized source picker.
- Exact HEAD TypeScript, ESLint, Jest and Source Contracts plus backend API/schema tests; real Android scanner/scale, provider staging and fiscal/PSP certification are separate **NOT RUN** gates.

## 9. Cross-repo implementation ownership and status

Canonical source ownership, policy model, backend ports, Flyway tables, external adapter requirements, quote/inventory commands, source-switch and migration runbooks belong in [backend ADR](https://github.com/kemallaydn/fac-pos-backend/blob/main/docs/POS_ARCH_003_MULTI_SOURCE_CATALOG_PRICING_INVENTORY.md).

This repo owns *presentation and interaction only*. No PMS credentials, supplier-specific business rules or independent tax/stock calculation here.

Current reality: backend internal priced catalog/stock, versioned policy resolver and certified provider integration **NOT IMPLEMENTED**; mobile only identity-only unpriced Kasa/lookup; all payment/device/provider release gates **NOT RUN**. [Issue #325](https://github.com/kemallaydn/fac-pos-mobile/issues/325) tracks this documentation decision only, not end-to-end delivery.
