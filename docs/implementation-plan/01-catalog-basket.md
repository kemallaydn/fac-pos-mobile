# FAC POS Mobile | Dahili katalog, kapsam ve kimlik sepeti

[Plan ana dizini](../../IMPLEMENTATION_PLAN.md) · [Canlı issue çalışma standardı](../agent/EXECUTION_QUEUE.md) · [Aktif ve tarihsel karar ayrımı](../architecture/CURRENT_AND_HISTORICAL.md)

Aşağıdaki bölümler eski planın yazıldığı tarihteki kanıt/görev notlarıdır; uygulanmayan hedefler, cihaz/CI ve finansal kabul durumları güncel issue ve kod üzerinden doğrulanır. Bağlantılar yeni dosya konumuna göre korunmuştur.

## Entry 015

### POS-ARCH-002 | Kasa barkod girişini küçük güvenli bileşene ayır (2026-11-29)

- [ ] [Issue #197](https://github.com/kemallaydn/fac-pos-mobile/issues/197): native `CatalogBarcodeInput` ref/Enter/64-char contract, saf `shouldFocusCatalogBarcode` scope/terminal gate, mevcut `CatalogPanel` GET ve basket mantığı korunacak. Yeni Jest + `CatalogTerminalPicker` regresyonu, exact-head JS/source CI ve doküman/agent checkpoint gerekiyor. [Kaynak detay](../../docs/architecture/POS_ARCH_002_CATALOG_SCANNER_INPUT.md). Gerçek keyboard-wedge focus, Android tablet/telefon, TalkBack, cihaz sertifikasyonu ve sağlayıcı parasal onayı **AYRI / NOT RUN**.


## Entry 019

### POS-DS-004 | Fiyat Gör caution notice source adoption (2026-11-29)

- [ ] [Issue #195](https://github.com/kemallaydn/fac-pos-mobile/issues/195): use shared `PosNotice` for exact prior unpriced warning, preserve outer testID, scoped lookup state and disabled money action. [Source/QA](../../docs/design/POS_DS_004_PRICE_LOOKUP_NOTICE.md), exact-head CI required, phone/tablet screenshot/TalkBack and PMS/PSP pricing acceptance still open.


## Entry 021

### POS-REF-003 shared asynchronous eligible terminal loader (2026-11-28)

- [ ] [Issue #180](https://github.com/kemallaydn/fac-pos-mobile/issues/180): both Kasa and Fiyat Gör use injected read-only terminal eligibility loader with synchronous double-tap guard, authenticated scope, generation cancellation, stale response fail-closed and explicit error retry. [Tests/contract](../../docs/POS_REF_003_ELIGIBLE_TERMINAL_USE_CASE.md). Exact-head CI before merge; partial #177 only, no financial activation.


## Entry 022

### POS-REF-002 shared pure terminal authorization (2026-11-28)

- [ ] [Issue #178](https://github.com/kemallaydn/fac-pos-mobile/issues/178): move shared authenticated store resolution and exact eligible terminal match out of screens into small pure `features/terminal` model with Node source tests and unchanged Kasa/Fiyat Gör behavior. Exact-head CI required. Broader network cancellation/use-case extraction #177 remains OPEN; no payment or native SDK enablement.


## Entry 023

### POS-UX-007: new independent Fiyat Gör identity-only slice (2026-11-28)

- [ ] [Issue #175](https://github.com/kemallaydn/fac-pos-mobile/issues/175): create source-backed modern PriceLookup tab with authorized terminal selection, safe barcode/Enter lookup and read-only result. Fail closed on NOT_FOUND/UNKNOWN/mismatch/scope changes; no price/tax/stock authorization, shopping cart mutation or payment. [Spec](../../docs/POS_UX_007_PRICE_LOOKUP_IDENTITY.md), exact-head CI and separate on-device acceptance. Broader legacy PriceLookup #174 remains OPEN.


## Entry 024

### POS-CAT-003 verified catalog store scope (2026-11-28)

- [ ] [Issue #172](https://github.com/kemallaydn/fac-pos-mobile/issues/172) hardens catalog UI and terminal/lookup eligibility against forged local store IDs/labels and stale baskets; source-backed tests and [spec](../../docs/POS_CAT_003_VERIFIED_CATALOG_SCOPE.md). Exact-head CI required before merge. Hardware scanner, authenticated staging PMS and price/stock authority remain separate gates.


## Entry 034

### POS-DS-005 | Kasa boş sepet erişilebilir ortak bileşen (2026-11-29)

- [ ] [Issue #199](https://github.com/kemallaydn/fac-pos-mobile/issues/199): `PosEmptyState` bileşenini gerçek `CashierOverview` içinde iki durumla tüket; testID/mesajlar, yetkisiz masking ve disabled payment aynı kalmalı. Yeni Jest + mevcut cashier/App regresyonu, exact-head JS/source CI ve [QA notu](../../docs/design/POS_DS_005_CASHIER_EMPTY_STATE.md). Gerçek telefon/tablet görsel-TalkBack/200% font ve sağlayıcı ödeme onayı ayrı ve açık.


## Entry 035

### POS-ARCH-003 | Kasa sepet satırlarını küçük UI bileşenine ayır (2026-11-29)

- [ ] [Issue #201](https://github.com/kemallaydn/fac-pos-mobile/issues/201): `CatalogBasketLine` her ürünü eski native testID, adet +/-/Kaldır ve `QuantityEditor` ile sunar; `CatalogPanel` tek yetkili basket/scoped search/clear/undo koordinatörü olarak kalır. [Doküman](../../docs/architecture/POS_ARCH_003_CATALOG_BASKET_LINE.md); yeni light/dark/999/adet Jest ve exact-head JS/source contracts CI şart. Native cihaz/büyük sepet/200% font/kontrast kabulü NOT RUN, finansal işlem kapalı.


## Entry 036

### POS-REF-001 | Tek ortak terminal seçim listesi (2026-11-29)

- [ ] [Teknik borç #177](https://github.com/kemallaydn/fac-pos-mobile/issues/177): zaten paylaşılan read-only eligibleTerminalUseCase üzerine `EligibleTerminalChoices` UI eklenerek Kasa/Fiyat Gör radio seçimleri ortaklaştırılıyor. [Kaynak/QA](../../docs/architecture/POS_REF_001_SHARED_TERMINAL_CHOICES.md). Mevcut terminalIsEligible, session/store invalidation ve network/duplicate guards korunmalı; yeni Jest, PriceLookupPanel ve CatalogTerminalPicker regresyonları, exact-head TS/Jest/source CI şart. Ortak React state yönetimi ile gerçek terminal/hardware/UX kabulü ayrı iş ve NOT RUN.


## Entry 046

### LEG-134 | Güvenli barkod alanına manuel geri odaklama (2026-11-29)

- [ ] [Mobile LEG-134 #157](https://github.com/kemallaydn/fac-pos-mobile/issues/157): mevcut `CatalogBarcodeInput` forwardRef, Enter/keyboard-wedge ve quickScan yetki politikası korunur. `CatalogPanel` içindeki **Barkod alanına odaklan** butonu yalnız mevcut geçerli oturum + server-returned mağaza + server-eligible UUID terminal ve idle durumunda etkin; tek etkisi aynı TextInput `focus()`. Tekrar scan, network, sepet, fiyat/ödeme/QR/native SDK yok; oturum kapanınca/foreign store/expired scope görünmez. Saf `canRequestCatalogBarcodeFocus`, `Leg134ScannerRefocus.test.tsx` unit+App component/two-theme regresyonu; [kapsam+gerçek cihaz QA](../../docs/design/LEG_134_SCANNER_REFOCUS.md). Exact HEAD Mobile JS/Jest/TS/ESLint + source contracts CI SUCCESS şart; Android HID wedge, 200% TalkBack, on-screen IME, staging/PSP/TMS/fiscal NOT RUN. LEG matris N→P sadece source, issue açık.



## Entry 048

### LEG-007 | Kasiyer çıkışında boş olmayan yerel kimlik sepeti uyarısı (2026-11-29)

- [ ] [Mobile LEG-007 #76](https://github.com/kemallaydn/fac-pos-mobile/issues/76): pinned `Home/Small/index.js` çıkışta evet/hayır `Alert` gösterir, sadece Login'e geçişi kanıtlar. Yeni `PosSessionPanel` mevcut server logout + local token/scope/basket reset sırasını koruyarak, `PosAppShell` `hasUnpricedBasket` true ise elle çıkıştan önce erişilebilir `Çıkışı iptal et` veya `Sepeti temizleyip çık` uyarısı gösterir. Oturum süresi dolması/foreign scope/https origin değişimi zorunlu local cleanup teyitsiz çalışır. Duplicate logout önlenir, ağda sunucu iptali doğrulanamazsa local token geri yüklenmez. `Leg007SafeManualLogout.test.tsx` no basket/cancel/confirm/double press/remote failure/stale prompt/light-dark ve 56dp. [Kaynak ve device QA](../../docs/design/LEG_007_LOCAL_BASKET_LOGOUT_GUARD.md). LEG-007 N→P **yalnız local nonfinancial basket UX**, kalıcı UNKNOWN/HOLD/SQLite kayıt kapanışı, actual provider, Android/TalkBack, staging session revocation, security acceptance **NOT RUN**. Mobile exact-head JS/TS/ESLint/Jest + Source Contracts SUCCESS olmadan merge yok, issue OPEN.



## Entry 049

### LEG-026 | Terminal yenilemede/degisiminde teyitsiz sepet silinmesini engelle (2026-11-29)

- [ ] [Mobile LEG-026 #90](https://github.com/kemallaydn/fac-pos-mobile/issues/90): frozen `CancelButton.js` `PERMISSION_CANCEL_DOCUMENT`, paymentDone, evet/hayır, finansal işlem log ve olası refund release koşulları OBSERVED, yeni sistemde mali iptal yetkisi ETKİN DEĞİL. Modern `CatalogPanel` zaten `basket-clear` iki aşamalı explicit confirm/fingerprint + cancel içerir; **eksik güvenlik UX**: `loadTerminals()` ve `chooseTerminal()` mevcut ürün kimlikleri varsa örtük `onClear()` yapabiliyor. Kullanıcının kaydedilmemiş kimlik sepeti varken terminal listesini GET veya yeni terminal seçimini açıkça temizlemeden engelle, açıklayıcı uyarı; sıfır satırda mevcut backend yetki kontrolü ve GET korunur. `Leg026GuardedTerminalBasketClear.test.tsx` light/dark, no hidden onClear/network, explicit cancel/confirm, scope fail-closed. [Kaynak ve açık mali kabul](../../docs/design/LEG_026_LOCAL_BASKET_CLEAR_GUARD.md). LEG-026 N→P **yalnız yerel unpriced basket UI**. Oturum süresi dolma/tenant değişimi güvenlik reseti engellenmez; fiscal/PSP/TMS/void/refund/permission/device/staging/security **NOT RUN**, issue açık. Mobile exact-head JS/TS/Jest/ESLint + Source Contracts CI SUCCESS olmadan merge yok.



## Entry 052

### LEG-010 | Bağımsız Fiyat Gör barkod odağına güvenli elle dönüş (2026-11-29)

- [ ] [Mobile LEG-010 #78](https://github.com/kemallaydn/fac-pos-mobile/issues/78): pinned `PriceLookup/index.js` native scanner type1 vs key buffer 500ms, manual `searchInput.focus()` ve Enter/search davranışı OBSERVED. Modern `PriceLookupPanel` mevcut auth/store/server-eligible terminal ve kimlik-only lookup (fiyat kapalı) üzerinde `price-lookup-barcode-refocus` minimum 56dp accessible butonu ekle; yalnız valid session+verified store+selected server-returned terminal ve idle durumunda etkin, tek etkisi `TextInput.focus()`. `priceLookupModel.focusAuthorizedPriceLookupBarcode` denied/null input için no-op, `Leg010PriceLookupRefocus.test.tsx` light/dark+expiry/foreign/no terminal/in-flight duplicate Enter/no network; mevcut lookup Enter, NOT_FOUND, stale response, fiyat kapalı. [Kaynak/güvenlik kısıtları](../../docs/design/LEG_010_PRICE_LOOKUP_SCANNER_REFOCUS.md). LEG-010 N→P **yalnız kaynak focus UX**, real HID/Android/500ms debounce/TalkBack/IME/provider signed PMS/PSP/TMS/fiscal/security NOT RUN, issue OPEN. Mobile exact-head JS/TS/ESLint/Jest + Source Contracts CI SUCCESS olmadan merge yok.



## Entry 054

### POS-UX-011 | Kasa sepet erişilebilirliği

- [ ] #164 / #160: adet=1 silme, ürün bazlı kaldırma, 999 disabled durumu ve yetkili son ürünlerin TalkBack metni. Exact HEAD CI ardından kaynak PR; cihaz TalkBack/200% ekran görüntüsü ve sağlayıcı kabulü ayrı, NOT RUN. Para ve ödeme kapalı.



## Entry 055

### POS-UX-012 | Kasa son ürünlerde metin büyütme

- [ ] Refs #160/#164: son ürün adı ve barkodu telefon/tablet görüntüsünde `numberOfLines=2` ile kesilmesin; satır sarma ve full accessible label devam etsin. Jest + exact HEAD JS/source-contract CI, ardından fiziksel Android 200% font ve ekran görüntüsü ayrı kapı. Para/fiş/terminal/PSP açılmaz.



## Entry 058

### POS-UX-013 | FOUND identity accessibility

- [ ] Kasa manuel GET sonucunda ürün adı + stok kodu + barkodu bir accessible RN summary olarak okut, fiyat/stok doğrulanmadı bilgisini seslendir; ürünü ekle eylemini ayrı tut. Jest light/dark, scope revoke ve exact-head CI, ardından gerçek Android TalkBack/200% font doğrulaması. Refs #160/#164.



## Entry 059

### POS-UX-014 | Adet doğrulama uyarısı erişilebilirliği

- [ ] Kasa QuantityEditor uyarısını ürün adına bağlayan screen-reader label; native error live-region korunsun, 1..999 validasyon ve buton davranışı değişmesin. Light/dark Jest, exact-head CI; fiziksel Android TalkBack ayrı. Refs #160/#201/#164.



## Entry 060

### POS-ARCH-004 | Kasa adet eylemleri için stateless sunum sınırı

- [ ] `CatalogBasketLine` +/-/Kaldır eylemlerini yeni `CatalogBasketQuantityActions` bileşenine taşı; testID, erişilebilir etiket, 56dp, 1/999 limitleri ve `onQuantity(barcode,quantity)` sözleşmesi aynı. Light/dark Jest, mevcut basket entegrasyon regresyonu ve iki exact-head CI kontrolü; cihaz testleri ayrı. Refs #201/#164. Finansal durum ekleme.



## Entry 061

### POS-UX-015 | Fiyat Gör kimlik özeti

- [ ] Read-only Fiyat Gör FOUND ürününü tam adı/stok kodu/barkodu ile tek accessible View'de duyur; para/stok doğrulanmadı metnini dahil et. Light/dark Jest ve scope revoke regresyonu; exact-head JS/source CI, gerçek Android TalkBack/%200 font ayrı. Refs #160/#164. Para/PSP/fiscal/terminal SDK açma.



## Entry 062

### POS-UX-017 | Maksimum adet disabled handler koruması

- [ ] Refs #201/#164: adet 999 iken disable edilmiş `+` eyleminin stale callback çağrısı 1000 dispatch etmesin. 998→999 geçerli, 999→1000 yasak; light/dark direct-handler Jest, mevcut sepet testleri, exact-head JS/source CI. Cihaz kabulü NOT RUN; fiyat/ödeme yok.



## Entry 063

### POS-UX-018 | Catalog FOUND sonucu scope sahibi doğrulaması

- [ ] Kasa FOUND preview + taslağa ekleme sadece aynı doğrulanmış session/merchant/store/baseURL/terminal/barcode bağlamında izinli olsun. İki yetkili mağaza arasında in-flight async yanıt ve pure predicate Jest; mevcut tarama/regresyon testleri, exact-head CI zorunlu. Gerçek cihaz/scanner, fiyat/tax/ödeme/PSP/fiscal açılmaz. Refs #164/#157/#160.



## Entry 064

### POS-UX-016 | Kasa adet taslağı barkod kapsamı

- [ ] Aynı mounted `QuantityEditor`, barkod değişip adet aynı kaldığında önceki ürünün taslak girişini ve hatasını göstermez; yeni ürün miktarıyla başlar. Light/dark Jest: hata, unsaved draft, identity switch, callback count; exact-head JS/source CI, gerçek Android ekran okuyucu ayrıca. Refs #201/#164/#160; finansal state yok.



## Entry 065

### POS-UX-019 | Aynı mağaza seçim nesnesi yeniden oluşturulunca state koruma

- [ ] `CatalogPanel` ve `PriceLookupPanel` scope invalidation effect dependency'sini seçili mağaza nesne referansı yerine merchantId/storeId ile sınırla. Kasa quick-scan focus effect de aynı kimlikleri izlesin. Light/dark Jest: eşdeğer yeni nesneyle terminal/barkod/FOUND korunur; farklı **yetkili** mağaza ID'siyle temizlenir. Exact-head CI ardından cihaz odağı/IME/200% yazı ayrı. Refs #157/#177/#164/#174; finansal authority yok.



## Entry 067

### POS-UX-021 | Mağaza seçimi için taslak kaybını önleyen onay

- [ ] Aynı yetkili mağaza tekrar seçildiğinde identity basket + undo korunacak. Farklı mağazaya geçişte kaydedilmemiş ürün varsa kullanıcıya sunucu doğrulamalı hedef isimle erişilebilir uyarı, vazgeç/onay eylemi; stale/double onay reddi. Onaylı gerçek değişimde eski volatile basket sıfırlaması, logout ve session expiry temizliği devam eder. Light/dark panel ve shell integration Jest, exact-head JS/source CI. Gerçek Android scanner/TalkBack/%200 font ayrı. Refs #164/#90; fiyat, stok, ödeme/HOLD/PSP/fiscal değişmez.
