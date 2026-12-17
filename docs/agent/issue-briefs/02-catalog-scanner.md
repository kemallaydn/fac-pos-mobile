# FAC POS Mobile | Dahili katalog, Fiyat Gör ve scanner

[Brief dizini](README.md) · [Geliştirme standardı](../EXECUTION_QUEUE.md) · [API sözleşmeleri](../../../API_CONTRACTS.md)

Snapshot: `52609c49d04dc7db2df63558d191f4d0437a121e` · 2026-12-17. Bu doküman teknik çalışma taslağıdır. Açık issue ve güncel `main` önceliklidir. Belgeler tek başına kod/CI/cihaz kabulü değildir.

Kimlik lookup, proposal ve manager draft herhangi bir satış fiyatı veya gerçek stok kanıtı değildir. Fiziksel scanner birim testten ayrı.

## İnceleme ve değişiklik sınırı

- [`src/features/catalog/CatalogPanel.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/catalog/CatalogPanel.tsx)
- [`src/features/price-lookup/PriceLookupPanel.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/price-lookup/PriceLookupPanel.tsx)
- [`src/features/catalog/InternalProductSearchDialog.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/catalog/InternalProductSearchDialog.tsx)
- [`src/features/catalog/CatalogBarcodeInput.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/catalog/CatalogBarcodeInput.tsx)
- [`src/features/terminal/useBarcodeReadIntent.ts`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/terminal/useBarcodeReadIntent.ts)
- [`src/features/catalog/InternalCatalogListPanel.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/catalog/InternalCatalogListPanel.tsx)

Kanonik alanlar ve erişim kararları backend'e aittir. Aşağıdaki maddeler aksi belirtilmedikçe mobil tablo değişikliği talep etmez. Yeni server tablo/index, DTO ve endpoint yalnız ilgili backend contract/issue kanıtlandığında tasarlanır; bilinmeyen iş kuralı tahmin edilmez.

## Issue 77: LEG-009 [CAT]: Barkod ile ürün sorgulama ekranı

[GitHub #77](https://github.com/kemallaydn/fac-pos-mobile/issues/77) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/PriceLookup/index.js) · Mevcut kanıt kapısı: `authorized-catalog`

- **Amaç, kaynak ve UI akışı:** `PriceLookupPanel.tsx` bağımsız Fiyat Gör; `CatalogPanel.tsx` Kasa kimlik arama. Barkod string (baş sıfırlar korunur), geçerli kapsam ve seçili terminalle eşleşen kimliği göster; Kasa dışı akış sepete yazmaz.
- **API, veri ve yetki:** `PosApiClient` iç katalog lookup DTO’ları, server `FOUND/NOT_FOUND/UNKNOWN`, barkod/terminal mismatch fail closed. Yetkili fiyat yoksa sayı, kampanya veya stok uydurma; mobil DB yok.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75) ve [#177](https://github.com/kemallaydn/fac-pos-mobile/issues/177) kapsam kanıtıyla mevcut manuel kimlik sorgusunu doğrula. [#174](https://github.com/kemallaydn/fac-pos-mobile/issues/174) içindeki mevcut Fiyat Gör arayüzü yeniden kullanılır; #174 kapanışı #77 için engel değildir.
- **Test, hata ve kabul kanıtı:** Aynı ve farklı barkod; 401/403, timeout, offline, yanlış dönen barkod, input edit ile önceki satırın temizliği, stale cevap; #78 cihaz kabulü ayrı. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 78: LEG-010 [CAT]: Sorgu sırasında scanner odak ve Enter davranışı

[GitHub #78](https://github.com/kemallaydn/fac-pos-mobile/issues/78) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/PriceLookup/index.js) · Mevcut kanıt kapısı: `hardware-scanner`

- **Amaç, kaynak ve UI akışı:** Kasa ve Fiyat Gör’de `useBarcodeReadIntent`, terminal epoch ve `CatalogBarcodeInput` / TextInput submit kullanıcı yolunu karakterize et. Eski 500 ms ham olay buffer’ı sadece legacy kanıtı, modern HID/SDK eşdeğeri değil.
- **API, veri ve yetki:** Mevcut salt okunur lookup; yalnız odaklı alan, güncel barkod ve aynı terminal ile bir çağrı. SDK attach/detach onayı yoksa manuel fallback; finans yazması yok.
- **Uygulama sırası:** Önce [#77](https://github.com/kemallaydn/fac-pos-mobile/issues/77) kapsamındaki manuel kimlik sorgusunun çalıştığını doğrula; ardından fiziksel HID ile odak ve Enter kontrolünü yap. Buradaki sıra #77'nin GitHub'da kapanmasını beklemeyi gerektirmez.
- **Test, hata ve kabul kanıtı:** Barkod hızlı değer update + aynı frame Enter, baş sıfır, prefix/suffix/64-char, Tab/blur, repeat, iki rapid barkod, ekran çıkış ve offline sonrası manuel. Jest yanında gerçek Android HID log/screenshot; `GET` sayısıyla doğrula. [#151](https://github.com/kemallaydn/fac-pos-mobile/issues/151) donanım kabulü bunun çıktısını kullanır. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 79: LEG-013 [CAT]: Ürün arama modalı ve seçim sonucu

[GitHub #79](https://github.com/kemallaydn/fac-pos-mobile/issues/79) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/ProductSearchModal/index.js) · Mevcut kanıt kapısı: `verified-catalog`

- **Amaç, kaynak ve UI akışı:** `InternalProductSearchDialog.tsx` ve `CatalogPanel`/`PriceLookupPanel` kaynaklarını yeniden kullan. Tamamlanmış arama sonuçları kimlik-only, seçim dialog kapanışı/odak iadesi ve isteğe göre exact barcode sorgusu; arama satırı otomatik sepet mutasyonu değil.
- **API, veri ve yetki:** `/api/v1/internal-catalog/items/search`, typed `InternalCatalogIdentitySearchQuery`; katalog sonucu fiyat/maliyet/stok değildir. Rol/mağaza/terminal ve eski arama generation guard.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75), [#77](https://github.com/kemallaydn/fac-pos-mobile/issues/77), [#80](https://github.com/kemallaydn/fac-pos-mobile/issues/80) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Boş/geçersiz, empty, yeni query sırasında eski response, son sayfa/tekrar, keyboard Back, TalkBack ilk odak; select yalnız doğru scoped row. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 80: LEG-014 [CAT]: Arama autocomplete ve klavye gezinimi

[GitHub #80](https://github.com/kemallaydn/fac-pos-mobile/issues/80) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/AutoCompleteModal/index.js) · Mevcut kanıt kapısı: `verified-catalog`

- **Amaç, kaynak ve UI akışı:** `InternalProductSearchDialog.tsx` mevcut arama/focus kontratını denetle, klavye ile sonuç gezinimi önerisini ayrı tut; kullanıcı ENTER ile tek seçim, Escape/Back ile sonuç seçmeden kapanış. Minimum arama ve debounce değerlerini kaynaktan al; yeni bir sayı varsayma.
- **API, veri ve yetki:** Aynı typed search endpoint, cache kapsamı değiştiğinde temizle; boş veya yetkisiz aramadan eski öneri taşınmasın. Mobil DB değişmez.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75), [#77](https://github.com/kemallaydn/fac-pos-mobile/issues/77) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Hızlı editler/out-of-order, Türkçe harf ve boşluk, async focus, TalkBack/keyboard, seçimsiz ENTER; Kasa ve Fiyat Gör dialog tutarlı fakat bağımsız state. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 81: LEG-017 [CAT]: Kategori gezinimi ve ürün listeleme

[GitHub #81](https://github.com/kemallaydn/fac-pos-mobile/issues/81) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js) · Mevcut kanıt kapısı: `verified-catalog`

- **Amaç, kaynak ve UI akışı:** `InternalCatalogListPanel`, `createRuntimeCategoryReviewOperator`, kategori proposal/review client’larını incele. OWNER ön inceleme/evidence yüzeyi ile kasiyer gerçek kategori gezintisini ayır; onaysız öneriyi yayınlanmış kategori gibi gösterme.
- **API, veri ve yetki:** `/api/v1/internal-category-proposals/...` türleri taslak/review kanıtı; public cashier category kontratı ve sıralama backend ile teyitsizse mevcut dialog kimlik-only kalır; mobil tablo eklenmez.
- **Uygulama sırası:** [#79](https://github.com/kemallaydn/fac-pos-mobile/issues/79), [#327](https://github.com/kemallaydn/fac-pos-mobile/issues/327) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Draft/denied/empty/pagination, farklı merchant, eski review response, onaysız yetki, gerçek kategori yokken menü devre dışı. Staging etiket/projection doğrulaması olmadan #81 kapanmaz. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 82: LEG-019 [CAT]: Ekranda ürün satır kartı ve barkod detayı

[GitHub #82](https://github.com/kemallaydn/fac-pos-mobile/issues/82) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/ProductItems.js) · Mevcut kanıt kapısı: `verified-catalog`

- **Amaç, kaynak ve UI akışı:** `CatalogBasketLine.tsx` ve Fiyat Gör kartında typed kimlik, ürün adı, barkod ve okunabilir durum rozetlerini doğrula; belirsiz sonucu önceki ürünle doldurma.
- **API, veri ve yetki:** Catalog identity DTO; barkod dize olarak kalır, TL/stoğun kanıtı yokken maske; veri yolu yoksa yeni endpoint/schema yok.
- **Uygulama sırası:** [#77](https://github.com/kemallaydn/fac-pos-mobile/issues/77), [#79](https://github.com/kemallaydn/fac-pos-mobile/issues/79) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Başında sıfır, yazı taşması/200% font, ürün değişimi, invalid barcode mismatch, etiketten rengin bağımsız okunabilirliği; hiçbir access token/PII ekrana/loga düşmemeli. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 84: LEG-020 [CAT]: Tartılı ürün gramaj/miktar giriş modalı

[GitHub #84](https://github.com/kemallaydn/fac-pos-mobile/issues/84) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/WeightModal/index.js) · Mevcut kanıt kapısı: `weight-policy`

- **Amaç, kaynak ve UI akışı:** Kimlik sepetindeki sayımlı tuş takımına tartı fallback ekleme. WeightModal legacy davranışını sadece pinli kaynakta incele; önce ürün birimi, net ölçüm ve onaylı cihaz/manuel giriş kararı; sonra ayrı typed editor.
- **API, veri ve yetki:** Gram–kg çevrimi, precision, min/max, dara ve stabil sample yetkisi henüz onay gerektirir. Birim yoksa 1 varsayma; stale/native sample için yeni işlem guard. Backend onaylı birim/stock kontratı olmadan mobil schema/route yok.
- **Uygulama sırası:** [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3), [#85](https://github.com/kemallaydn/fac-pos-mobile/issues/85), [#88](https://github.com/kemallaydn/fac-pos-mobile/issues/88) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Locale decimal, sıfır/negatif, timeout ve önceki gecikmiş sample, yenilenen ürün/terminal. İki art arda farklı ağırlık, real device ve metrology kanıtı ayrı. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 174: POS-UX-006: Eski FİYAT GÖR ekranının bağımsız modern akışı ve güvenli fiyat durumu

[GitHub #174](https://github.com/kemallaydn/fac-pos-mobile/issues/174)

- **Amaç, kaynak ve UI akışı:** Exact main `PriceLookupPanel.tsx` ayrı Fiyat Gör, `InternalProductSearchDialog` ve shared terminal state mevcut. Tarihsel PMS/stockPriceNo/Hopi fiyat kaynağını canlı kural sayma; bu issue'nun PMS fiyat maddesi 5 Aralık scope düzeltmesiyle sadece tarihsel.
- **API, veri ve yetki:** Aktif hedef internal verified scoped quote/price; kimlik lookup do not expose numbers. Backend endpoint gerekirse ayrı onay; identity-only preserved, no basket calls.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75) ve [#177](https://github.com/kemallaydn/fac-pos-mobile/issues/177) kapsam kanıtıyla manuel kimlik akışı ilerleyebilir. [#78](https://github.com/kemallaydn/fac-pos-mobile/issues/78) yalnız fiziksel scanner kabulü için gerekir; manuel işin önkoşulu değildir. [Backend #160](https://github.com/kemallaydn/fac-pos-backend/issues/160) legacy fiyat araştırmasıdır, aktif fiyat otoritesi değildir.
- **Test, hata ve kabul kanıtı:** Manual/HID/SDK ayrı, search invalid/timeout/wrong response, SKU/currency/expiry/role, selected terminal state. Doküman testi fiziksel cihaz kabulü değil. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 327: POS-ARCH-003-IMPL: Mobil dahili katalog, fiyat, stok ve Kasa epic'i

[GitHub #327](https://github.com/kemallaydn/fac-pos-mobile/issues/327)

- **Amaç, kaynak ve UI akışı:** Yalnız bağımsız POS: `InternalProductAdminPanel`, `InternalCatalogListPanel`, `CatalogPanel`, `PriceLookupPanel`, `CashierWorkspace`; source-complete M1–M4'ü tekrar açma. Önce scoped kategori/identity, sonra onaylı unit/price/stock read, sonra server quote ve en son yetkili tahsilat/fiscal.
- **API, veri ve yetki:** Backend #178 kapalı tarihsel epic (aktivasyon değil), #207 gerçek issuance gate. Mevcut admin draft/observation/approved quote ayrı. Mobile DB item-pricing source değil; cross-scope, role, CAS/409, no inferred price or total.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75), [#174](https://github.com/kemallaydn/fac-pos-mobile/issues/174), [#177](https://github.com/kemallaydn/fac-pos-mobile/issues/177), [#191](https://github.com/kemallaydn/fac-pos-mobile/issues/191); [Backend #178](https://github.com/kemallaydn/fac-pos-backend/issues/178) — kapanmış kapsam geçmişi, aktivasyon kanıtı değil; [Backend #207](https://github.com/kemallaydn/fac-pos-backend/issues/207) — authority/issuance gate Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** E2E synthetic list/scope, expiry, status unknown, authorized quote, duplicate/restart and hardware/accessibility gate. Partial PR Refs; sırf draft tests green diye epic kapatılmaz. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.
