# FAC POS Mobile | E-belge, tahsilat ve avans

[Brief dizini](README.md) · [Geliştirme standardı](../EXECUTION_QUEUE.md) · [API sözleşmeleri](../../../API_CONTRACTS.md)

Snapshot: `52609c49d04dc7db2df63558d191f4d0437a121e` · 2026-12-17. Bu doküman teknik çalışma taslağıdır. Açık issue ve güncel `main` önceliklidir. Belgeler tek başına kod/CI/cihaz kabulü değildir.

Sürüm/ülke/sağlayıcı onayı olmadan belge eşik kuralı, avans izni veya tahsilat endpointi icat edilmez. Mevcut kaynak sınırları yetki veya entegrasyon göstermez.

## İnceleme ve değişiklik sınırı

- [`src/app/navigation/posNavigationPolicy.ts`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/app/navigation/posNavigationPolicy.ts)
- [`src/features/recovery/SaleRecoveryIndicator.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/recovery/SaleRecoveryIndicator.tsx)
- [`src/infrastructure/http/PosApiClient.ts`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/infrastructure/http/PosApiClient.ts)

Kanonik alanlar ve erişim kararları backend'e aittir. Aşağıdaki maddeler aksi belirtilmedikçe mobil tablo değişikliği talep etmez. Yeni server tablo/index, DTO ve endpoint yalnız ilgili backend contract/issue kanıtlandığında tasarlanır; bilinmeyen iş kuralı tahmin edilmez.

## Issue 135: LEG-103 [FISCAL]: E-arşiv alıcı adı ve VKN/TCKN formu

[GitHub #135](https://github.com/kemallaydn/fac-pos-mobile/issues/135) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/EArchiveInvoice/index.js) · Mevcut kanıt kapısı: `fiscal-policy`

- **Amaç, kaynak ve UI akışı:** E-Arşiv alıcı formu yetkili akışta conditional VKN/TCKN, unvan/ad ve required-field uyarısı; alıcının kişisel verisini JIT collect. Receipt state’tan kimlik formuna otomatik tahmin yok.
- **API, veri ve yetki:** GİB/entegratör güncel sözleşmesi, belge türü, legal basis ve field requirements onayı yok. PII loglanmaz; client validation server acceptance değildir.
- **Uygulama sırası:** [#108](https://github.com/kemallaydn/fac-pos-mobile/issues/108), [#136](https://github.com/kemallaydn/fac-pos-mobile/issues/136) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Kurumsal/bireysel, boş/invalid ve format variation, input masking, cancel, region/role change; sandbox synthetic. #136 kararını eşik varsaymadan bekle. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 136: LEG-104 [FISCAL]: Fatura alt/üst eşik alan zorunlulukları

[GitHub #136](https://github.com/kemallaydn/fac-pos-mobile/issues/136) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/EArchiveInvoice/index.js) · Mevcut kanıt kapısı: `verified-fiscal`

- **Amaç, kaynak ve UI akışı:** Fatura eşik kuralını uygulamada sabit TL veya tarihe gömme. Backend/uzman doğrulanmış sürümlü kural ile hangi alanların required olduğunu belirler.
- **API, veri ve yetki:** Belge türü, tax date, currency scale, exception scenario ve yuvarlama uzman onayı gerekli. Veri yokken form yeni bir fiş türünü seçmez.
- **Uygulama sırası:** [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Alt/eşit/üst ve test fixture date/version, amount updates, midnight, foreign currency; source change aktif modali invalidate eder. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 137: LEG-108 [FISCAL]: E-arşiv basılı fiş tercihi

[GitHub #137](https://github.com/kemallaydn/fac-pos-mobile/issues/137) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/EArchiveInvoice/index.js) · Mevcut kanıt kapısı: `printer-contract`

- **Amaç, kaynak ve UI akışı:** E-Arşiv basılı tercih seçimini belgenin düzenlenmesi ve yazıcı durumundan ayır; onaylanmış tercih olmadan otomatik basma yok.
- **API, veri ve yetki:** Backend approved consent/receipt channel, legal defaults, printer adapter; tercih cash settle yetkisi değil. API/DB alanı varsayılmaz.
- **Uygulama sırası:** [#135](https://github.com/kemallaydn/fac-pos-mobile/issues/135), [#150](https://github.com/kemallaydn/fac-pos-mobile/issues/150) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Tercih yok, tür değişince reset, yazıcı offline iken e-belge durumu korunur, late callback. Gerçek görev #150 ve yasal onay. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 138: LEG-109 [FISCAL]: İşlem sonrası QR kodlu fiş kanalı

[GitHub #138](https://github.com/kemallaydn/fac-pos-mobile/issues/138) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/OrderSalesDetail.js) · Mevcut kanıt kapısı: `receipt-provider`

- **Amaç, kaynak ve UI akışı:** İşlem sonrası QR yalnız doğrulanmış makbuz resolver'a referans taşır; expiry ve duplicate share sonucu para/gün sonu değişmez.
- **API, veri ve yetki:** Canonical fiscal receipt verification URL/format/TTL ve PII maskesi yetkili kaynaktan. Client hash üreterek resmi belge id iddia etmez.
- **Uygulama sırası:** [#108](https://github.com/kemallaydn/fac-pos-mobile/issues/108), [#135](https://github.com/kemallaydn/fac-pos-mobile/issues/135) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Missing/expired or wrong-merchant QR, contrast/density, düşük bağlantı, staging read-only link; share replay satış yazmaz. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 139: LEG-111 [COLLECT]: Tahsilatlar ana menüsü

[GitHub #139](https://github.com/kemallaydn/fac-pos-mobile/issues/139) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Collections/index.js) · Mevcut kanıt kapısı: `collection-policy`

- **Amaç, kaynak ve UI akışı:** Tahsilatlar ana menüsü `posNavigationPolicy` benzeri capability gate'le açılır; yetkili türler ve unsupported seçenekleri ayır.
- **API, veri ve yetki:** #117 müşteri ve #139 tahsilat rolü farklı. Backend operation allowlist/scope required. Menü yeni endpoint veya gerçek ödeme başlatmaz.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75), [#117](https://github.com/kemallaydn/fac-pos-mobile/issues/117) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** 403/expired, direct route, empty capability, keyboard navigation, UNKNOWN geçişi; scoped test data only. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 140: LEG-112 [COLLECT]: HADİ WEB fatura tahsilatı geçişi

[GitHub #140](https://github.com/kemallaydn/fac-pos-mobile/issues/140) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Collections/HadiOperations.js) · Mevcut kanıt kapısı: `tompay-contract`

- **Amaç, kaynak ve UI akışı:** Legacy HADİ WEB geçişi açık onaylı provider bağlantısı olmadan yok. Modern geçiş authenticated handoff gibi görünse bile user intent ve güvenli dönüş ayrıdır.
- **API, veri ve yetki:** Provider HTTPS origin, state/redirect, signed result and scoped receipt ID approved; plain token/query/log yok. Embedded web vs external Safari kararını doğrula.
- **Uygulama sırası:** [#139](https://github.com/kemallaydn/fac-pos-mobile/issues/139) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Cancel/back, invalid result, untrusted redirect URL, no network/missing auth and duplicate arrival; UI authorized evidence only. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 141: LEG-113 [COLLECT]: Web tahsilat yenileme ve iptal ekranı

[GitHub #141](https://github.com/kemallaydn/fac-pos-mobile/issues/141) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/WebPayment/Small/index.js) · Mevcut kanıt kapısı: `payment-sandbox`

- **Amaç, kaynak ve UI akışı:** Web tahsilat refresh vasıtasıyla mevcut sonucu oku, iptal ayrı açık intent; timeout no-op değil UNKNOWN, tekrar tahsilat oluşturma.
- **API, veri ve yetki:** Provider status/cancellation endpoints, transaction from own scope, irreversible state rule and idempotency require approval. Client stable correlation.
- **Uygulama sırası:** [#140](https://github.com/kemallaydn/fac-pos-mobile/issues/140) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Refresh geç/no response, cancel duplicate and late provider success, operator switch etmesi; success state yalnız authoritative result. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 142: LEG-116 [COLLECT]: Diğer tahsilat işlemleri menüsü

[GitHub #142](https://github.com/kemallaydn/fac-pos-mobile/issues/142) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Collections/CollectionsOtherOperations.js) · Mevcut kanıt kapısı: `collection-policy`

- **Amaç, kaynak ve UI akışı:** 'Diğer tahsilat' menüsünü yalnız server allowed features; kategorileri takipçi sağlayıcı isimlerinden türetme. Desteklenmeyen hedef route safe back.
- **API, veri ve yetki:** Allowlist operation+role/merchant/store/terminal contract, money write guard; yalnız UI proje kabulünde yeni API yok.
- **Uygulama sırası:** [#139](https://github.com/kemallaydn/fac-pos-mobile/issues/139) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Empty, mixed enabled/disabled, stale menu and direct link, deny/cancel ve clean screen state. Yok olan capability görünümü ürün onayı gerektirir. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 143: LEG-117 [ADVANCE]: Avans ve para çekme navigasyonu

[GitHub #143](https://github.com/kemallaydn/fac-pos-mobile/issues/143) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/OtherOperations/index.js) · Mevcut kanıt kapısı: `cash-policy`

- **Amaç, kaynak ve UI akışı:** Avans ve para çekmeyi ayrı route/action; menüye erişim ve gerçek custody move ayrı yetkiler. Scope strip ile rol ve terminal tespitini kullan.
- **API, veri ve yetki:** İşletme onayı, kasa bakiyesi ve işlem tipi permission yoksa tüm write actions default-off; UI’dan amount/terminal tahmin edilmez.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75), [#139](https://github.com/kemallaydn/fac-pos-mobile/issues/139) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** CASHIER deny, authorized list/loading/error, açıklama/red flag, Back ve expired scope. Menü açılışı bakiye hareketi üretmez. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 144: LEG-118 [ADVANCE]: Avans alma ve para çekme formu

[GitHub #144](https://github.com/kemallaydn/fac-pos-mobile/issues/144) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/AdvanceWithdrawal/Tablet/index.js) · Mevcut kanıt kapısı: `cash-policy`

- **Amaç, kaynak ve UI akışı:** Formda advance/withdrawal işlem türü açık, minor units amount, currency, purpose/reason ve explicit confirm; disabled checkout alt akışı.
- **API, veri ve yetki:** Backend role + balance/version + accounting/audit + idempotency policy onayı gerekli; no mobile ledger. UNKNOWN sonrası status query only.
- **Uygulama sırası:** [#143](https://github.com/kemallaydn/fac-pos-mobile/issues/143), [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** 0/negative, balance +1, currency, cancel/no requests, concurrent withdrawal, timeout after commit and user switch. Financial staging rollout gate. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.
