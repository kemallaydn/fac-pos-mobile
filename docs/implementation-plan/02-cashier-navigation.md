# FAC POS Mobile | Kasiyer yerleşimi, navigasyon ve erişilebilirlik

[Plan ana dizini](../../IMPLEMENTATION_PLAN.md) · [Canlı issue çalışma standardı](../agent/EXECUTION_QUEUE.md) · [Aktif ve tarihsel karar ayrımı](../architecture/CURRENT_AND_HISTORICAL.md)

Aşağıdaki bölümler eski planın yazıldığı tarihteki kanıt/görev notlarıdır; uygulanmayan hedefler, cihaz/CI ve finansal kabul durumları güncel issue ve kod üzerinden doğrulanır. Bağlantılar yeni dosya konumuna göre korunmuştur.

## Entry 001

### POS-ARCH-003 mobile | Additional barcode for an existing active product

- [x] Add strict no-retry `PosApiClient.addInternalProductBarcode` and secure OWNER/MANAGER manual edit UI after explicit server product version GET; client rejects malformed and stale responses, old callbacks and duplicate in-flight writes. Existing list refresh invalidates stale aliases.
- [x] Jest for light/dark UI, 409/manual recheck, duplicate native callbacks and stale session, strict HTTP request/response and leading zeros. Source-only, not Android hardware acceptance.
- [ ] Exact PR HEAD JS baseline (TS/ESLint/Jest/HTTPS) + Source Contracts SUCCESS; backend #262 must also reach main and publish compatible contract before production use.
- [ ] Real scanner/IME/TalkBack, Android 360-1280dp, production flag and merchant approval; live price/stock/quote/PSP/fiscal remain BLOCKED. No native scanner SDK.


## Entry 006

### POS-UX-061 | Radio semantics and accessible selection

- [x] Use radio `checked` instead of generic `selected` for Kasa/Fiyat Gör server-listed terminals and local basket sort controls.
- [x] Tests for both choices, all light/dark variants, selected transitions and sorting without basket/server mutations.
- [ ] Same PR HEAD mobile JavaScript (TS/ESLint/Jest) and Source Contracts green; conflict-free squash merge.
- [ ] Real Android TalkBack / 200% font, phone/tablet QA and hardware/provider staging evidence. #160 and #177 remain OPEN.


## Entry 010

### POS-ARCH-003 M4 | Strict admin-only INTERNAL price DRAFT (2026-12-02)

- [ ] [Mobile #334](https://github.com/kemallaydn/fac-pos-mobile/issues/334): exact safe 64-bit decimal string typed create/find/get/revise client, admin-only form from existing product list, explicit currency/minor scale, confirmed lookup before writes, optimistic version and unknown outcome/callback lock, light/dark tests. [Detailed contract](../../docs/architecture/POS_ARCH_003_M4_INTERNAL_PRICE_DRAFT_ADMIN_MOBILE.md). Backend [B1.7 #192](https://github.com/kemallaydn/fac-pos-backend/pull/192) full Java25/Postgres CI green/merge and mobile exact-head JS + Source Contracts success required prior to merge.
- [ ] Approved POS-internal price/tax/rounding/currency/unit rules, signed server quote, store inventory ledger and device/payment staging tests. Do not source an unapproved price DRAFT into Kasa. Withdrawn external ERP/HYBRID work is not part of this item.


## Entry 011

### POS-ARCH-003 M3 | Voluntary owner-manager product metadata management (2026-12-02)

- [ ] [Scoped mobile #332](https://github.com/kemallaydn/fac-pos-mobile/issues/332): strict unpriced versioned GET detail/PATCH description/POST disable client, safe current server version, confirmation and no repeat on uncertain outcome, no old session A→B→A, light/dark Jest tests, existing list compatibility. [M3 contract](../../docs/architecture/POS_ARCH_003_M3_VERSIONED_PRODUCT_ADMIN_MOBILE.md); backend #187 [PR #188](https://github.com/kemallaydn/fac-pos-backend/pull/188) SUCCESS/merged. Exact mobile PR HEAD JS/Jest/TS/ESLint/HTTPS and Source Contracts CI required before merge.
- [ ] Approved POS-internal pricebook, stock ledger, unit/tax authority and device/PSP/fiscal acceptance are separate work. External ERP/HYBRID source policy has been withdrawn.


## Entry 012

### POS-ARCH-003 M2 | OWNER/MANAGER internal products list (2026-12-01)

- [ ] [Scoped #330](https://github.com/kemallaydn/fac-pos-mobile/issues/330): versioned GET internal catalog read-only identity, strict matched tenant/stored aliases with page≤1000/limit≤50, no-store, phone/tablet manager-only manual list and A→B→A guards. Requires same PR-head TS/ESLint/Jest/HTTPS + source contracts SUCCESS and clean expected-head squash. Backend [#184](https://github.com/kemallaydn/fac-pos-backend/pull/184) already merged; internal feature still OFF by default. Parent [#327](https://github.com/kemallaydn/fac-pos-mobile/issues/327) remains OPEN for real units/pricing/stocks and provider/hardware acceptance.


## Entry 013

### POS-ARCH-003 M1 | Nonfinancial INTERNAL product identity form (2026-12-01)

- [ ] [Mobile #328](https://github.com/kemallaydn/fac-pos-mobile/issues/328): typed exact 201 POST, strictly scoped owner-manager voluntary product identity admin form, no-store, fail-closed after role/session A→B→A, no hidden retries on unknown outcome. [Doc](../../docs/architecture/POS_ARCH_003_M1_INTERNAL_PRODUCT_ADMIN_MOBILE.md). Exact PR HEAD JS/TS/ESLint/Jest/source-contract PASS and backend [#181/#182](https://github.com/kemallaydn/fac-pos-backend/pull/182) merge required before source acceptance; mobile epic #327 remains OPEN.


## Entry 016

### POS-UX-008 | Market Kasa responsive layout initial source delivery (2026-11-29)

- [ ] [Issue #191](https://github.com/kemallaydn/fac-pos-mobile/issues/191): compose existing scanner/basket (one state) and safe unpriced Kasa summary for handheld, stacked narrow tablet, two-column mid-tablet and three-column wide tablet; actual category/favorites intentionally unavailable, existing Fiyat Gör read-only route only.
- [Contract and known gaps](../../docs/design/POS_UX_008_MARKET_CASHIER_LAYOUT.md): exact-head TypeScript/Jest/source CI before squash. On-device 360/768/1280dp screenshots, keyboard scanner focus, TalkBack/200% font/contrast and sticky handheld summary **not yet accepted**. Source-only PR cannot close Kasa epic #164 or any provider-backed LEG issue.


## Entry 018

### POS-DS-001 | Shared Kasa status/action UI primitives (2026-11-29)

- [ ] [Issue #185](https://github.com/kemallaydn/fac-pos-mobile/issues/185): first safe Design System slice under epic #164: `PosActionButton`, `PosNotice` and real `CashierOverview` migration, disabled payment by construction, existing testIDs and source regressions. [Contract/remaining gates](../../docs/design/POS_DS_001_SHARED_CASHIER_PRIMITIVES.md). Exact-head required CI before merge; phone/tablet screenshot, TalkBack, contrast and physical scanner/device acceptance separately NOT RUN. This does not complete the whole modern cashier or enable price/payment.


## Entry 025

### POS-UX-003 safe recent cashier lines (2026-11-28)

- [ ] [Issue #170](https://github.com/kemallaydn/fac-pos-mobile/issues/170): scoped four-line recent basket preview in modern phone/tablet overview, no money or payment. Source/Jest regression and exact-head CI required; no device validation or legacy parity acceptance claimed. See `docs/POS_UX_003_RECENT_CASHIER_LINES.md`.


## Entry 026

### POS-UX-002 cashier session/store header (2026-11-28)

- [ ] [Issue #168](https://github.com/kemallaydn/fac-pos-mobile/issues/168) source-only safe cashier scope strip: trusted actor/merchant/store/role presentation, no trust inference from local selection labels, device state permanently unverified; exact-head CI required. Legacy parity LEG-028/132, real terminal activation, on-device accessibility and regulated payment acceptance stay separately open.


## Entry 027

### In progress: POS-UX-001 cashier workspace (2026-11-28)

- [ ] [Issue #165](https://github.com/kemallaydn/fac-pos-mobile/issues/165) modern safe cassette of basket counts and unavailable amount/payment. Source code and Jest smoke are in the feature PR; exact-head CI, Android screenshot/real devices and deeper legacy feature parity remain independent gates. No financial activation. See `docs/POS_UX_001_SAFE_CASHIER_SUMMARY.md`.


## Entry 032

### POS-ARCH-001 | AppShell navigation display extraction (2026-11-29)

- [ ] [Issue #187](https://github.com/kemallaydn/fac-pos-mobile/issues/187) migrates local `menu()` rendering to `PosNavigationMenu` without changing route ids, session guards, financial actions or tablet/phone behavior. New source Jest tests plus unchanged App/Shell regressions. [Design/acceptance spec](../../docs/architecture/POS_ARCH_001_NAVIGATION_MENU.md). Exact-head CI before merge. Further AppShell refactors, hardware UX and the full Kasa epic remain OPEN.


## Entry 033

### POS-DS-003 | Consistent ping state notices (2026-11-29)

- [ ] [Issue #193](https://github.com/kemallaydn/fac-pos-mobile/issues/193): consume `PosNotice` in connectivity result without modifying `GET /api/v1/system/ping`, generation guard, stage text or session URL lock. Required exact-head JS/source CI and visual accessibility/device follow-up; [scope and gaps](../../docs/design/POS_DS_003_CONNECTIVITY_NOTICES.md). Avoid any false finance/terminal readiness inference.


## Entry 037

### POS-UX-009 | Handheld Kasa sabit durum dock'u (2026-11-29)

- [ ] [Issue #206](https://github.com/kemallaydn/fac-pos-mobile/issues/206): telefon Kasa `operations` rotasında `ScrollView` dışında / alt nav üstünde, fiyatsız ve ödeme kapalı tek dock; authenticated `scoped` olmayan eski adetler maskelenir, `CashierWorkspace` direct/tablet default `full` korunur; telefon `recent-only` ile son ürünler listesini, eski undo regresyonunu korur. [Ayrıntı / gerçek cihaz kontrolü](../../docs/design/POS_UX_009_HANDHELD_STICKY_DOCK.md). New Jest + preexisting App/workspace/basket regression; exact-head JS/source CI şart, fiziksel 360–480dp keyboard-wedge, 200% font/TalkBack ve IME örtüşme testleri **NOT RUN**.


## Entry 038

### POS-DS-006 | Semantic palette 4.5:1 kontrast kaynak kapısı (2026-11-29)

- [ ] [LEG-137 #160](https://github.com/kemallaydn/fac-pos-mobile/issues/160) için P0 kaynak test dilimi: `PosPaletteContrast.test.ts` ile mevcut 20 light/dark foreground/background pairing AA normal-text eşiğinde otomatik korunur. [Sınır ve ekran/device test gereksinimi](../../docs/design/POS_DS_006_PALETTE_AA_CONTRAST.md). Exact-head JS/source CI şart, gerçek 200% Android / TalkBack / ekran görüntüsü ve vendor/provider onayı ayrı, ödeme kapalı.


## Entry 039

### POS-UX-010 | Telefon Kasa keyboard/IME kaynak güvenliği (2026-11-29)

- [ ] [Issue #209](https://github.com/kemallaydn/fac-pos-mobile/issues/209): `CashierKeyboardAwareDock`, sadece handheld Kasa `route=operations`, native keyboardDidShow/hide olayında dock gizle/göster, unmount'ta listener cleanup; tek güvenilir basket/scoped maskeleme ve disabled ödeme korunsun. [QA açıklaması](../../docs/design/POS_UX_010_KEYBOARD_AWARE_DOCK.md). Jest event/cleanup + eski App/undo testi, exact-head JS/source CI şart; gerçek cihaz scanner/IME/200% font/TalkBack testleri NOT RUN. #154/#157/#164 tamamlanmadı.


## Entry 042

### LEG-136 | Sunucu bağlamına dayalı sade yerel menü (2026-11-29)

- [ ] [LEG-136 #159](https://github.com/kemallaydn/fac-pos-mobile/issues/159) source-only: `posNavigationPolicy` yalnız geçerli oturum ve seçilmiş sunucuya ait mağaza/rol üzerinden Kasa/Fiyat Gör gösterir; AUDITOR/unknown/expired/foreign/missing store için Başlangıç/Ayarlar; signed-out mevcut disabled preview değişmez. Telefon/tablet aynı `PosNavigationMenu` listesi ve `PosAppShell` activeRoute guard'ı; oturum çıkışında/süre dolunca Home. Rol yükseltme veya server izin verilmiyor. [İlgili kaynak ve gerçek cihaz/RBAC kabul koşulları](../../docs/design/LEG_136_ROLE_SCOPED_NAVIGATION.md). Pure model/Jest RN/App entegrasyonu + önceki Jest regresyonu, current exact-head mobile JS/TS/Jest/ESLint & source contracts CI SUCCESS şart. LEG issue gerçek staging role değişimi, owner security review, 200% font/TalkBack ve provider/finansal kapıları bitmeden açık kalır.



## Entry 043

### LEG-137 | Telefon/tablet %200 yazı ölçeği ve başlık semantiği (2026-11-29)

- [ ] [LEG-137 #160](https://github.com/kemallaydn/fac-pos-mobile/issues/160): `PosNavigationMenu` ekran genişliği ve `useWindowDimensions().fontScale` ile Android büyük yazıda telefon 4 tab'ını >=1.6 ölçekte 2x2 sarar, 56dp min dokunma, selected/a11yHint korunur. Tablet yan menüsü logo altında `ScrollView` ile kısa ekranda erişilebilir kalır. Başlangıç/Kasa/Fiyat Gör/Ayarlar ekran başlıkları `accessibilityRole=header`. Koyu/açık palet ve mevcut AA testi korunur; yeni kaynak Jest erişilebilirlik testleri, App regresyonu, [kaynak+cihaz QA planı](../../docs/design/LEG_137_LARGE_TEXT_NAVIGATION.md). Exact-head JS/TS/Jest/ESLint ve source contracts CI SUCCESS şart. Gerçek Android 200% font, TalkBack, 360–1280dp screenshot, scan/IME ve provider/fiscal acceptance **NOT RUN**, issue OPEN.



## Entry 045

### LEG-135 | Fiş sonucu başarı/HOLD/ret salt okunur örnek bileşeni (2026-11-29)

- [ ] [LEG-135 #158](https://github.com/kemallaydn/fac-pos-mobile/issues/158): `src/features/receipt/receiptOutcomeModel.ts` local/unknown/provisional state'lerin tümünü HOLD olarak sınıflandırır, ödeme sonrası TMS/fiscal/fiş hatasını yanlışlıkla ödeme reddi saymaz. Farklı kasiyer/terminal/PSP kanıtı olmadan gerçek başarı yok: `ReceiptOutcomePreview.tsx` yalnız test edilen, canlı Kasa'ya bağlanmamış örnek UI; fiş bastırma, QR, SMS/email, sepet temizleme, ödeme POST ve replay YOK. `__tests__/Leg135ReceiptOutcomePreview.test.tsx` HOLD, explicit ret, tüm aşama onayı, telefon/tablet bağımsız light/dark ve no-action regresyonu; [kaynak/QA belgesi](../../docs/design/LEG_135_RECEIPT_OUTCOME_PREVIEW.md). Mobile exact PR HEAD JS/TypeScript/Jest/ESLint + Source Contracts CI SUCCESS olmadan merge yok; gerçek provider verified correlation DTO, Android/TalkBack/screenshot, staging/security ve fiscal acceptance NOT RUN, issue açık.



## Entry 053

### LEG-028 | Telefon/tablet Kasa satış değil geçici liste durum başlığı (2026-11-29)

- [ ] [LEG-028 #92](https://github.com/kemallaydn/fac-pos-mobile/issues/92) frozen `SalesMainHeader.js`: legacy `SATIŞ` başlığı + dolu sepet satır badge; refund back `releaseRefund/clean*` source gözlemi etkin ödeme veya iade yetkisi değil. Modern Kasa `CashierIdentityDraftStatusHeader` tek başlık, `CashierWorkspace` altında mevcut `scoped` ve volatile barcode identity sepet; sunucu taslağı/satışı oluşturulmadı, kaydı bilinmiyor. `OTURUM GEREKLİ` / `BOŞ ÜRÜN LİSTESİ` / `GEÇİCİ ÜRÜN LİSTESİ` + sabit `Satış başlatılmadı · Ödeme kapalı`. `Leg028CashierDraftStatusHeader.test.tsx`: light/dark, scope false eski PII/sayım gösterilmez, nonempty/empty güncellenir, telefon/tablet birer header, mevcut para ve disabled payment duplike edilmez. [Kaynak ve kabul](../../docs/design/LEG_028_IDENTITY_DRAFT_STATUS_HEADER.md). LEG-028 N→P sadece kaynak UI; backend signed sale ID/payment/VOID/refund/fiscal/Android/staging/security NOT RUN; #92 açık. Merge yalnız PR current HEAD JS/TS/ESLint/Jest+Source Contracts SUCCESS olduğunda.



## Entry 056

### POS-MOB | Scope transition barcode input hygiene

- [ ] Source: catalog scanner text, basket search and sort reset on auth/store/URL scope change, no new payment/GET. Regression test for logout/relogin light/dark and refocus disabled until server terminal selection. Exact-head CI and separate real Android scanner acceptance required. Refs #157/#78/#164.



## Entry 057

### POS-MOB | Rapid scan scope-reset fail-closed

- [ ] Auth/store/baseURL transition quickScan OFF by default (no inherited auto-add), explicit toggle still works after eligible terminal reselected. Add dark/light Jest and exact PR HEAD JS/source-contract CI. Real HID/native scanner device checks NOT RUN. Refs #157, #78 and #164 remain open.
