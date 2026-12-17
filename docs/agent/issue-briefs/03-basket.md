# FAC POS Mobile | Kimlik sepeti ve taslak

[Brief dizini](README.md) · [Geliştirme standardı](../EXECUTION_QUEUE.md) · [API sözleşmeleri](../../../API_CONTRACTS.md)

Snapshot: `52609c49d04dc7db2df63558d191f4d0437a121e` · 2026-12-17. Bu doküman teknik çalışma taslağıdır. Açık issue ve güncel `main` önceliklidir. Belgeler tek başına kod/CI/cihaz kabulü değildir.

Kimlik sepeti ödeme talimatı değildir. Scope veya kullanıcı değişince eski state kullanılamaz; local undo ile mali karşı işlem farklıdır.

## İnceleme ve değişiklik sınırı

- [`src/features/catalog/catalogDraftModel.ts`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/catalog/catalogDraftModel.ts)
- [`src/features/catalog/CatalogBasketLine.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/catalog/CatalogBasketLine.tsx)
- [`src/features/catalog/IdentityDraftPanel.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/catalog/IdentityDraftPanel.tsx)
- [`src/features/cashier/CashierOverview.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/cashier/CashierOverview.tsx)

Kanonik alanlar ve erişim kararları backend'e aittir. Aşağıdaki maddeler aksi belirtilmedikçe mobil tablo değişikliği talep etmez. Yeni server tablo/index, DTO ve endpoint yalnız ilgili backend contract/issue kanıtlandığında tasarlanır; bilinmeyen iş kuralı tahmin edilmez.

## Issue 85: LEG-021 [BASKET]: Sepete ürün ekleme ve satır tekrarlarını ele alma

[GitHub #85](https://github.com/kemallaydn/fac-pos-mobile/issues/85) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/BasketItems.js) · Mevcut kanıt kapısı: `identity-basket`

- **Amaç, kaynak ve UI akışı:** `CatalogPanel`, `catalogDraftModel` ve `CatalogBasketLine`: yalnız mevcut scoped FOUND kimliğini tüket; satır çoğaltma/birleştirme için mevcut identity modelini karakterize et, yeni birim normalizasyonu yapma.
- **API, veri ve yetki:** Aynı mağaza, seçili terminal ve aktif seans; ID/model ayrımı korunur. Taslak identity-only, `/api/v1/identity-drafts` explicit save ayrı; fiyat/ödemeye yetki vermez.
- **Uygulama sırası:** [#77](https://github.com/kemallaydn/fac-pos-mobile/issues/77), [#82](https://github.com/kemallaydn/fac-pos-mobile/issues/82) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Tek/duble ENTER, aynı ve farklı barcode veya eşleşen alias, tüketilmiş draw, scope reset, total unavailable. Sanal callback iki satır/iki save üretmesin. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 86: LEG-022 [BASKET]: Tek satır ürünü silme ve geri bildirim

[GitHub #86](https://github.com/kemallaydn/fac-pos-mobile/issues/86) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/KeyPad.js) · Mevcut kanıt kapısı: `authorization`

- **Amaç, kaynak ve UI akışı:** `CatalogBasketLine` silme denetimi ve `PosAppShell` kapsamlı undo yolu. Yerel identity satırı kaldırma ile kaydedilmiş veya mali belge satırı iptalini ayır.
- **API, veri ve yetki:** Yerel değişiklikte API yok; identity-draft update ayrı, mali iptal endpointi uydurma; eski undo store/terminal değişince geçersiz.
- **Uygulama sırası:** [#85](https://github.com/kemallaydn/fac-pos-mobile/issues/85), [#87](https://github.com/kemallaydn/fac-pos-mobile/issues/87) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Tek satır, son satır, ikinci silme, undo, screen switch ve scope expiry; kaydedilmiş taslak silme/ödeme çağrısı çıkmadığını test et. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 87: LEG-023 [BASKET]: Satır iptalinde yönetici yetki sorgusu

[GitHub #87](https://github.com/kemallaydn/fac-pos-mobile/issues/87) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/KeyPad.js) · Mevcut kanıt kapısı: `reviewed-rbac`

- **Amaç, kaynak ve UI akışı:** LEG-023 ön koşulunu mali satır iptaliyle eşle; mevcut kimlik satırı düzeltmesini yetki yükseltme gibi kullanma. Onaylanırsa API’ye rol ve transaction-bound lisanslı yetki kanıtı gitsin.
- **API, veri ve yetki:** OWNER/MANAGER gibi rolleri varsayma; backend rol, audit, tekrar ve kimlik şeması belirsiz. UI rol kontrolü tek başına yeterli değil; yönetici parolası yerelde tutulmaz.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75), [#85](https://github.com/kemallaydn/fac-pos-mobile/issues/85) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Onaysız rol, yanlış mağaza/terminal, timeout ve replay; izin belgesi yoksa mali iptal aksiyonu kapalı. Gerçek izin policy onayı olmadan kapanmaz. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 88: LEG-024 [BASKET]: Sepette miktar değişimi ve giriş sınırları

[GitHub #88](https://github.com/kemallaydn/fac-pos-mobile/issues/88) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/ProductItems.js) · Mevcut kanıt kapısı: `qty-policy`

- **Amaç, kaynak ve UI akışı:** `CatalogBasketLine.tsx` içindeki sayımlı quantity editor ile saf uygulama doğrulamasını hizala. Tam sayı sınırını mevcut modelden al; tartı ve para decimal entry ayrı.
- **API, veri ve yetki:** Scope-bound satır, kabul edilmeyen giriş eski tutarı artırmaz; server price/stok hesabı yok. DB/endpoints değişmez (taslak kaydetmek ayrı).
- **Uygulama sırası:** [#85](https://github.com/kemallaydn/fac-pos-mobile/issues/85) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Sıfır/negatif, üst sınır+1, leading zeros, iptal, stale modal/scope switch, large font keypad; tartılı ürün #84'a yönlendirilir. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 89: LEG-025 [BASKET]: Sepet ara toplam ve ödemeye geçiş kapısı

[GitHub #89](https://github.com/kemallaydn/fac-pos-mobile/issues/89) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/TotalPriceItem.js) · Mevcut kanıt kapısı: `authoritative-price`

- **Amaç, kaynak ve UI akışı:** `CashierWorkspace`/`CashierOverview` içinde identity-only özet; fiyat yetkisi yoksa ara toplam 'kullanılamıyor', ödeme disabled. Sunucu quote ve satır ordinal/KDV/para birimi/expiry kanıtından önce gerçek toplam hesaplama yok.
- **API, veri ve yetki:** Mevcut price-draft bir teklif değildir. Yetkili quote için backend #207 / mobil #327 takip edilir; mobil tablo ve hesap default-off.
- **Uygulama sırası:** [#85](https://github.com/kemallaydn/fac-pos-mobile/issues/85), [#327](https://github.com/kemallaydn/fac-pos-mobile/issues/327); [Backend #207](https://github.com/kemallaydn/fac-pos-backend/issues/207) — yetkili quote/issuance gate Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Empty, UNKNOWN, expired version, wrong store, missing price, cross-currency, stale total: para ve ödeme açılmaz. İleride yetkili quote E2E + revoked guard ayrı. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 90: LEG-026 [BASKET]: Sepet tümünü iptal etme ve teyit

[GitHub #90](https://github.com/kemallaydn/fac-pos-mobile/issues/90) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/CancelButton.js) · Mevcut kanıt kapısı: `authorized-cancel`

- **Güncel kaynak kanıtı, yeniden geliştirme değil:** [Leg026GuardedTerminalBasketClear](https://github.com/kemallaydn/fac-pos-mobile/blob/main/__tests__/Leg026GuardedTerminalBasketClear.test.tsx) mevcut nonfinancial sepeti terminal yenileme/değişiminde sessizce silmez. Issue'nun bakiye, mali iptal veya sağlayıcı kapsamı halen bu parçadan ayrı.
- **Amaç, kaynak ve UI akışı:** Kasa yerel sepeti sıfırlama / IdentityDraftPanel kaydedilmiş taslak iptali / mali satış iptalini ayrı göster. Kimlik-only işi teyitten önce koru.
- **API, veri ve yetki:** Mevcut scoped identity-draft DELETE varsa sadece yetkili taslak için; mali proposal API/kompanzasyon onayı yok. Timeout sonrasında otomatik DELETE tekrarı veya yerel final durum yok.
- **Uygulama sırası:** [#85](https://github.com/kemallaydn/fac-pos-mobile/issues/85), [#87](https://github.com/kemallaydn/fac-pos-mobile/issues/87) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Teyit iptali, boş sepet, başkasına ait draft, sürüm/race, stale modal, timeout; sunucu açık işi yeniden okuyana dek kapandı denmez. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 91: LEG-027 [BASKET]: Satıcı seçimi ve ürün-satıcı ilişkilendirme

[GitHub #91](https://github.com/kemallaydn/fac-pos-mobile/issues/91) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/SellerSearchModal/index.js) · Mevcut kanıt kapısı: `server-policy`

- **Amaç, kaynak ve UI akışı:** Sepette seçilen satıcı ve ürün-satıcı ilişkisinin kaynağını #123 ile eşle; kimlik-only seçici için satıcı kaydı, mağazadaki satış rolü ve reset kurallarını önce belgeler.
- **API, veri ve yetki:** Mobile `catalogDraftModel` bugün satıcı/komisyon authority değil. Backend satıcı id kaynağı ve satır ilişkisi sözleşmesi yoksa write yok; tenant boundary ve PII maskesi.
- **Uygulama sırası:** [#85](https://github.com/kemallaydn/fac-pos-mobile/issues/85), [#123](https://github.com/kemallaydn/fac-pos-mobile/issues/123) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Yanlış mağaza, duplicate isim, silinmiş satıcı, ürün değişimi ve mevcut satır kaybolmadan iptal. Seçim düştüğünde eski backend alan gönderilmez. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 92: LEG-028 [BASKET]: Satış başlığı sepet kimliği ve durum göstergesi

[GitHub #92](https://github.com/kemallaydn/fac-pos-mobile/issues/92) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/SalesMainHeader.js) · Mevcut kanıt kapısı: `sale-lifecycle`

- **Amaç, kaynak ve UI akışı:** Kasa başlığında kimlik taslağı ve gerçek satış ayrımı. IdentityDraftPanel/SaleRecoveryIndicator hazır yüzeyleri yeniden kullan, UNKNOWN/HOLD normal taslaktan farklı, para simgesi yok.
- **API, veri ve yetki:** Typed IdentityDraftSnapshot ile server-authoritative recovery bilgisi ayrı; yeni DB/endpoint yok. Draft UUID gösterimi kısaltılmış, merchant/store/terminal/auth anahtarları loglanmaz.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75), [#85](https://github.com/kemallaydn/fac-pos-mobile/issues/85) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Boş, yerel taslak, kayıtlı, revizyon, restore error, HOLD; başka oturumun başlık/id’si görünmez. Accessibility durum metnini tek duyuru olarak ölç. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 93: LEG-029 [BASKET]: Tablet sepet üç sütun yerleşimi ve hızlı aksiyonlar

[GitHub #93](https://github.com/kemallaydn/fac-pos-mobile/issues/93) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Tablet/index.js) · Mevcut kanıt kapısı: `ui-qa`

- **Amaç, kaynak ve UI akışı:** `CashierWorkspace.tsx` wide kompozisyonu viewport yerine kullanılabilir genişlikte doğrula: hızlı erişim + ürün/sepet + özet. Dar tablet 2/tek kolon olabilir, yalnız gerçekten mevcut aksiyon aktif.
- **API, veri ve yetki:** Görsel değişiklik; sepet ve Kasa state tek instance, API/DB etkisi yok; price unavailable maskesi aynı.
- **Uygulama sırası:** [#85](https://github.com/kemallaydn/fac-pos-mobile/issues/85), [#191](https://github.com/kemallaydn/fac-pos-mobile/issues/191) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** 768 dp ve üst/alt sınırlar, 1100/1280dp, 200% font, sidebar ve yatay/dikey, terminal değişimi; ödeme kapalı kalmalı. #191 görsel fiziksel kanıtıyla kapatılır. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 94: LEG-030 [BASKET]: Telefon kasiyer akışında tek elle kullanım

[GitHub #94](https://github.com/kemallaydn/fac-pos-mobile/issues/94) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/index.js) · Mevcut kanıt kapısı: `ui-qa`

- **Amaç, kaynak ve UI akışı:** Tek elle kullanımda fokus scan→satır→özet; `CashierWorkspace` ve `CashierKeyboardAwareDock` ile mevcut ekran state'ini bölmeden sticky/katlanabilir görünüm uygula.
- **API, veri ve yetki:** Görsel çift checkout otoritesi oluşturmaz; API/DB yok. Klavye ve footer sepeti ya da terminal uyarısını kapatmamalı.
- **Uygulama sırası:** [#85](https://github.com/kemallaydn/fac-pos-mobile/issues/85), [#93](https://github.com/kemallaydn/fac-pos-mobile/issues/93) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** 360–480 dp, tek el, soft keyboard, scroll + talkback, 200% font, Back ve scanner Enter; terminal değişince gizli eski sepet yok. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 95: LEG-032 [BASKET]: Tutar modalı decimal tuş takımı ve iptal

[GitHub #95](https://github.com/kemallaydn/fac-pos-mobile/issues/95) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/AmountModal/index.js) · Mevcut kanıt kapısı: `money-policy`

- **Amaç, kaynak ve UI akışı:** Tutar modalı #88 sayımlı miktardan ayrı; yalnız onaylı para birimi ve minor unit sözleşmesi varsa typed decimal. Görsel prototip açık finans aksiyonuna bağlanmaz.
- **API, veri ve yetki:** Server canonical scale/rounding, decimal parser ve onaylı kapsam belirsiz; JS float ve otomatik 0 yok. Cancel intent hiç yazmaz, schema/API onaysız.
- **Uygulama sırası:** [#88](https://github.com/kemallaydn/fac-pos-mobile/issues/88), [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** tr-TR virgül, tek ayraç, fractional digit sınırı, çok büyük değer, yapıştırma, cancel, store switch; gerçek işleme ancak #100 ve onayla. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.
