# FAC POS / Modern cashier UX design brief (v1)

**Design target:** React Native CLI POS for handheld (~360-480 dp) and touchscreen tablet (~768-1280 dp), operated by a busy cashier on store terminals. **Outcome:** scan to an authoritative basket and receive a confirmed, auditable payment/receipt outcome with the fewest safe touches. This is a **design specification**, not a current shipping screenshot, certification or implemented UI claim.

## Product character

Calm, precise, fast, accessible; fintech-grade trust without a banking-app detour. Not a clone of the legacy UI: honor legacy business flows while modernizing hierarchy, responsive composition, and uncertainty states. Turkish-first labels and locale-specific decimal/currency. No false reassuring green for unverified money movement.

## Information architecture / routes

Primary: **Kasa** (scan & basket), **Ödemeler** (current transaction steps), **İşlemler** (iade, tahsilat, müşteri, avans/çekme), **Raporlar** (X/Z + vendor day-close), **Ayarlar** (device pairing, store, roles). Secondary routes: barcode/price lookup, customer details/KVKK, campaign/points, provider recovery, e-arşiv, receipt detail and diagnostic history. Existing `PosAppShell` currently has only `Başlangıç/İşlemler/Ayarlar`: migration must not activate missing routes before real contracts exist.

## Tablet shell (landscape)

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ FAC POS  | Mağaza / Kasa 03 | Kasiyer | Ağ ● | Cihaz ● | Oturum 12:34  │
├──────────────────┬──────────────────────────────┬────────────────────────┤
│ KATEGORİLER      │ SEPET / SATIŞ               │ TOPLAM VE AKSİYONLAR  │
│ Ürün ara         │ Barkod okut... [⏎]          │ Ara toplam             │
│ Hızlı ürünler    │ Ürün | Adet | Birim | Tutar │ İndirim / KDV         │
│ Favoriler        │ Satır seç / Adet / İptal     │ Ödenecek tutar        │
│                  │                             │ [ÖDEMEYE GEÇ]         │
│                  │                             │ Açık taslak/Kurtarma  │
└──────────────────┴──────────────────────────────┴────────────────────────┘
```

**Tablet**: target proportions 22/46/32, configurable by breakpoint. Basket always visible; amount and status sticky; scanner field owns focus when eligible. Display current merchant/store/terminal and device readiness separately. Never start payment merely by scanning a code.

**Handheld**: top session/scope strip, fixed scanner-first entry, scrollable basket, persistent bottom total + primary action. Payments move into full-screen stepper with large method tiles, explicit 'Kalan' and 'Onaylanmadı/HOLD' states. One-handed controls; no invisible gestures for destructive actions.

## Visual tokens (proposal)

- Design scale: 4/8/12/16/24/32 spacing; corner radius 8/12/16; minimum touch target **56 dp**, payment keypad **64 dp** where size permits.
- Semantic surfaces: canvas `#F6F8FB`, white cards `#FFFFFF`, ink `#142238`, muted `#63758C`, stroke `#D9E1EA`, action blue `#1769E0` (validate WCAG 2.2 AA contrast before locking). Dark palette must be token-derived and independently contrast-tested.
- Distinct status semantics: **Taslak** neutral; **Hazır** blue; **İşlem sürüyor** amber with progress; **Onaylandı** green only with authoritative evidence; **Bilinmiyor/HOLD** amber/red text + inspect-only action; **Reddedildi** red with precise reason; **Fiş bekliyor** not equal to failed charge.
- Typography: system sans with tabular-figure currency and high-contrast numeric sizes (total ~28-36sp tablet and ~24-30sp mobile). Use icon + explicit text, never color alone. No reliance on tiny footnotes on a cashier device.

## Figma-ready screen briefs and acceptance tests

| Screen | Essential visual elements | Required states |
|---|---|---|
| UX-01 Login / scope | merchant logo, secure login, store/terminal choice, remaining session, logout | bad credentials, rate limit, expired session, offline, suspended terminal |
| UX-02 Scan / lookup | focus-preserving barcode input, fast search, category chips, unknown-item feedback | found, missing, duplicate barcode, timeout, offline, prohibited SKU |
| UX-03 Basket | item rows, quantity, unit, seller, discount markers, undo, clear/void permission | empty, partial, stale quote, amount unavailable, manager approval |
| UX-04 Offer preview | server totals, tax, discount provenance, campaign conflicts, exact validity | loading, expired quote, denied method, revised price |
| UX-05 Payment | total/paid/remaining, method tiles, exact tender, confirm step, once-only request | partial, refused, approved, timeout/UNKNOWN/HOLD, recovery-only |
| UX-06 Receipt | confirmed sale ID, amount, fiscal status, print/share controls | no receipt, printer failed but payment approved, share denied |
| UX-07 Returns | original sale search, item/tender capacity, authorized reason and two-person gate | approved, partial, already refunded, missing source proof |
| UX-08 Customer + KVKK | minimum data, consent purpose and server-confirmed OTP | user declines, validation, retry limit, lockout, expiry |
| UX-09 Report / day close | X read-only, Z irreversible separated, per-provider settlement state | preview, approval needed, failed print, offline, reconciliation hold |
| UX-10 Device/settings | vendor, firmware/license, pairing, test, no false financial readiness | disconnected, missing SDK, permissions, profile revoked |

## Critical micro-interactions

1. Scanner input remains ready after confirmed catalog result, not after an unresolved payment; duplicate scan intent should be discernible and undoable before money is involved.
2. Sticky **Kalan tutar** from the server-authorized offer, not a JS float. Show payer method icon and explicit applied amount per tender.
3. Destructive action asks for exact item/amount/actor; manager approval when required, never silent delete.
4. After timeout, display **İşlemin sonucu doğrulanamadı. Yeniden ödeme başlatılmayacak. Durumu sorgula.** Only permitted read-only reconciliation can continue.
5. Confirmed card debit with failed printer -> '**Ödeme onaylandı. Fiş yazdırılamadı.**' with separate supervised reprint, never back to a fresh charge.
6. Offline indicator is NOT a checkout permission; show authorized read-only draft/recovery state and safe exit.
7. Hold submission, payment, release, e-arşiv, bank settlement buttons are visibly disabled until domain/role/provider gates proven; never use clickable fake success.

## QA and design delivery

Deliver per-screen design tokens, compact/expanded variants, loaded/empty/error/UNKNOWN/denied states, keyboard/focus map, accessibility labels and TalkBack order, 200%-text checks, landscape tablet and 360dp handheld screenshot comparison, RTL-safe mirroring where applicable, and performance budgets to be measured on a device. Any unsafe missing state blocks screen acceptance. Require sanitized UI fixtures, not production transaction records.

## Suggested component map

`PosShell`, `ScopeStatusBar`, `ScannerField`, `CategoryRail`, `ProductSearch`, `BasketLine`, `QuantityStepper`, `OrderTotals`, `TenderTile`, `PaymentProgress`, `HoldBanner`, `ReceiptDelivery`, `ApprovalSheet`, `DeviceHealthCard`, `DayCloseChecklist`. Components are **proposed**, not presumed implemented.

## Implementation companion: retail-market-first design delivery (POS-INT-008)

Use [RETAIL_POS_DESIGN_SYSTEM_PLAN.md](RETAIL_POS_DESIGN_SYSTEM_PLAN.md) as the **screen/component delivery checklist** for this v1 brief. It preserves the single shared domain while adding explicit supermarket vs apparel **presentation profiles**, handheld/tablet state matrix, scanner/weight/keyboard focus validation, design component extraction, contrast/accessibility acceptance, and separate physical-device/provider evidence.

Order: (1) shared semantic tokens/components, (2) Kasa as phone/tablet reference with safe read-only states, (3) link every LEG behavior to concrete UI and backend contract, (4) staging/vendor/physical-device acceptance. A Figma-ready or generated reference is **not** a screenshot of working FAC POS. Verified server quote and payment approval remain requirements for displaying authorized money or enabling checkout.
