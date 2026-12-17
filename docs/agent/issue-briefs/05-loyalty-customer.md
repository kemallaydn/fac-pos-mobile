# FAC POS Mobile | Sadakat ve müşteri

[Brief dizini](README.md) · [Geliştirme standardı](../EXECUTION_QUEUE.md) · [API sözleşmeleri](../../../API_CONTRACTS.md)

Snapshot: `52609c49d04dc7db2df63558d191f4d0437a121e` · 2026-12-17. Bu doküman teknik çalışma taslağıdır. Açık issue ve güncel `main` önceliklidir. Belgeler tek başına kod/CI/cihaz kabulü değildir.

Bunlar mevcut auth/DTO inceleme sınırlarıdır, aktif sadakat/müşteri entegrasyonu kanıtı değildir. Sağlayıcı, veri işleme ve gizlilik kuralı yoksa işlem kapalı.

## İnceleme ve değişiklik sınırı

- [`src/app/navigation/posNavigationPolicy.ts`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/app/navigation/posNavigationPolicy.ts)
- [`src/features/session/PosSessionPanel.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/session/PosSessionPanel.tsx)
- [`src/infrastructure/http/PosApiClient.ts`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/infrastructure/http/PosApiClient.ts)

Kanonik alanlar ve erişim kararları backend'e aittir. Aşağıdaki maddeler aksi belirtilmedikçe mobil tablo değişikliği talep etmez. Yeni server tablo/index, DTO ve endpoint yalnız ilgili backend contract/issue kanıtlandığında tasarlanır; bilinmeyen iş kuralı tahmin edilmez.

## Issue 110: LEG-063 [LOYALTY]: Hediye kartı okutma ve manuel giriş

[GitHub #110](https://github.com/kemallaydn/fac-pos-mobile/issues/110) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/GiftCardPaymentScreen/index.js) · Mevcut kanıt kapısı: `gift-contract`

- **Amaç, kaynak ve UI akışı:** Legacy kart okutma/elle giriş farkını belge; gelecek kart formunda maskeli preview ve salt okunur eligibility. Bellek/süre sınırlı, ekran çıkınca temizle.
- **API, veri ve yetki:** Gift-card provider + stable token/format sözleşmesi yok. Kart numarasını sepet kimliği, log veya local DB'ye taşıma; redemption ve balance ayrı permission.
- **Uygulama sırası:** [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3), [#103](https://github.com/kemallaydn/fac-pos-mobile/issues/103) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Yanlış uzunluk, keyboard wedge enter/cancel, gateway timeout, başka merchant, stale response; live değeri kullanma. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 111: LEG-064 [LOYALTY]: Hediye kartı PIN ve puan seçim akışı

[GitHub #111](https://github.com/kemallaydn/fac-pos-mobile/issues/111) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/GiftCardPaymentScreen/index.js) · Mevcut kanıt kapısı: `gift-contract`

- **Amaç, kaynak ve UI akışı:** Kart PIN ve puan seçimini tek doğrulanmış tender intent'e bağla; maskeli PIN, geri çıkış, yeniden girişte boş; kontroller onaylı adapter'a bırak.
- **API, veri ve yetki:** PIN/puan yapısı ve retry/rate-limit provider tarafından onaylanmalı; yerel cache, log, analytics ve offline replay yok.
- **Uygulama sırası:** [#110](https://github.com/kemallaydn/fac-pos-mobile/issues/110), [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Yanlış PIN/redaction, kilit/denial, 0/izinli puan, authoritative balance değişimi, geç callback ve duplicate debit yok. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 112: LEG-072 [LOYALTY]: TomPay puan kullanımı modalı

[GitHub #112](https://github.com/kemallaydn/fac-pos-mobile/issues/112) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/TomPayPointsModal/index.js) · Mevcut kanıt kapısı: `tompay-contract`

- **Amaç, kaynak ve UI akışı:** TomPay puan modalı desteklenmediğinde görünüm kapalı. Aktif olursa yalnız server-confirmed puan/limit ve açık kullanım teyidi, checkout’tan bağımsız loading.
- **API, veri ve yetki:** Provider points-versus-currency dönüşümü/TTL ve ledger callback, merchant scope onaysız; eski puan→TL eşlemesi uygulanmaz.
- **Uygulama sırası:** [#103](https://github.com/kemallaydn/fac-pos-mobile/issues/103), [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Puan yok/available, limit üstü, timeout status UNKNOWN, tekrar, logout ve settle sonrası balance rejimi. Sertifikalı sandbox ayrı. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 113: LEG-073 [LOYALTY]: Hopi müşteri arama modalı

[GitHub #113](https://github.com/kemallaydn/fac-pos-mobile/issues/113) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/HopiCustomerSearchModal/index.js) · Mevcut kanıt kapısı: `hopi-contract`

- **Amaç, kaynak ve UI akışı:** Hopi müşteri araması salt okunur; geçici arama alanı, maskeli sonuç, boş/deny ve açık seçim. Müşteri id checkout'a izin kanıtı değil.
- **API, veri ve yetki:** Partner bağlantısı, arama kriteri ve masking, veri işleme amacı/saklama onayı yok. İşlem dışı ID/telefonu persist etme.
- **Uygulama sırası:** [#117](https://github.com/kemallaydn/fac-pos-mobile/issues/117), [#120](https://github.com/kemallaydn/fac-pos-mobile/issues/120) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Unknown/multiple/refused, scoped selection, cancellation, shop change ve debounce/error; yanlış müşteri ödeme intent'ine bağlanmasın. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 114: LEG-074 [LOYALTY]: HopiPay ödeme modalı

[GitHub #114](https://github.com/kemallaydn/fac-pos-mobile/issues/114) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/HopiPayPaymentModal/index.js) · Mevcut kanıt kapısı: `hopipay-contract`

- **Amaç, kaynak ve UI akışı:** HopiPay modalı yalnız verified customer context + mevcut quote + approved method ile gelecekte açılır; #115 enum çözülmeden ödeme düğmesi kapalı.
- **API, veri ve yetki:** Provider method code/amount approval/idempotency/status query/settlement; local authorization veya provider credential saklama yok.
- **Uygulama sırası:** [#103](https://github.com/kemallaydn/fac-pos-mobile/issues/103), [#113](https://github.com/kemallaydn/fac-pos-mobile/issues/113), [#115](https://github.com/kemallaydn/fac-pos-mobile/issues/115) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Legacy 11 ve 13 ayrı synthetic fixtures; HOLD, duplicate callback, revoked merchant, release/tender mismatch; provider sandbox kanıtsız kapatma yok. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 115: LEG-075 [LOYALTY]: Legacy ödeme type 11/13 HopiPay mapping çelişkisini karakterize et

[GitHub #115](https://github.com/kemallaydn/fac-pos-mobile/issues/115) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/utils.js) · Mevcut kanıt kapısı: `code-review`

- **Güncel kaynak kanıtı, yeniden geliştirme değil:** [legacyHopiPayCodeEvidence](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/legacy/legacyHopiPayCodeEvidence.ts) ve [karakterizasyon testleri](https://github.com/kemallaydn/fac-pos-mobile/blob/main/__tests__/Leg075HopiPayCodeConflict.test.ts) mevcut; 11 ve 13 `CONFLICT_BLOCKED`, tüm sonuçlar `paymentAllowed:false`. Var olan kanıtı linkle; yalnız otoritatif vendor/policy kararı eksik.
- **Amaç, kaynak ve UI akışı:** Pinli Payment utils ve çağıran ekran/dispatch eşlemesini iki sütun tabloya kaydet: kod→label ve kod→adapter route; 11 ve 13 çelişkisini belge, seçme.
- **API, veri ve yetki:** Sadece kod inceleme ve de-identified fixture; yeni method enum/API/schema veya mali işlem yok. Merchant payment-policy owner/vendor authoritative mapping beklenir.
- **Uygulama sırası:** Listelenmiş bekleyen mobil önkoşul yok; ilgili repo ve cihaz politikası yine geçerli. Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** İki code path fixture, bilinmeyen kod sessiz default olmasın; karar gelene dek HopiPay disabled. Evidence, mapper ve ilgili issue linklerini ekle. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 116: LEG-076 [LOYALTY]: Tom Kredi müşteri seçim modalı

[GitHub #116](https://github.com/kemallaydn/fac-pos-mobile/issues/116) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/TomKrediCustomerSearchModal/index.js) · Mevcut kanıt kapısı: `tompay-contract`

- **Amaç, kaynak ve UI akışı:** Tom Kredi müşteri seçimi sadece verified identities ve maskeli minimum bilgi; kredi uygunluğu ve ödeme/borç aktifleştirmesi ayrı gate.
- **API, veri ve yetki:** Kredi onay sözleşmesi, veri yayılımı, rıza ve müşteri id eşleşmesi sağlanmadan action disabled, mobile DB yok.
- **Uygulama sırası:** [#103](https://github.com/kemallaydn/fac-pos-mobile/issues/103), [#117](https://github.com/kemallaydn/fac-pos-mobile/issues/117), [#120](https://github.com/kemallaydn/fac-pos-mobile/issues/120) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Multiple eligibility, müşteriyi değiştirince eski kredi intent invalid, deny/offline, timeout ve double submit; provider sandbox/gizlilik onayı. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 117: LEG-077 [CUSTOMER]: Müşteri işlemleri giriş ve yetki görünümü

[GitHub #117](https://github.com/kemallaydn/fac-pos-mobile/issues/117) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/CustomerOperations/index.js) · Mevcut kanıt kapısı: `crm-contract`

- **Amaç, kaynak ve UI akışı:** Menüye müşteri işlemleri ancak role/scoped capability doğrulandıysa; direkt deep-link yolu da fail-closed. `PosNavigationMenu`/`posNavigationPolicy` mevcut görünürlük yüzeyi.
- **API, veri ve yetki:** Backend müşteri read/write ayrımı ve role policy onaysızsa menu disabled/gizli; UI gating backend auth değil. PII ekranına generic telemetry yok.
- **Uygulama sırası:** [#73](https://github.com/kemallaydn/fac-pos-mobile/issues/73), [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** OWNER/MANAGER/CASHIER/AUDITOR rol matrisi gerçek rule ile, session expiry, cross-store ve deep link; erişim reddi eski sonucu göstermez. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 118: LEG-078 [CUSTOMER]: Müşteri ad e-posta telefon ve kimlik formu

[GitHub #118](https://github.com/kemallaydn/fac-pos-mobile/issues/118) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/CustomerOperations/CustomerAddScreen.js) · Mevcut kanıt kapısı: `privacy-policy`

- **Amaç, kaynak ve UI akışı:** Müşteri formu ad/e-posta/telefon/kimlik alanları: gerekli/opsiyonel ve formatı approved contract'tan; hatalı sonucu alana bind et, cancel unsaved.
- **API, veri ve yetki:** PII amaç/minimization/saklama, maskleme ve backend validation/duplicate policy gerekir; TCKN/VKN zorunluluğu client tahmini değil; log yok.
- **Uygulama sırası:** [#117](https://github.com/kemallaydn/fac-pos-mobile/issues/117), [#119](https://github.com/kemallaydn/fac-pos-mobile/issues/119) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Unicode ad, normalizasyon, duplicate, valid/invalid, network timeout, cancel and keyboard; sent revoke, replay suppression. Gerçek veri kullanma. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 119: LEG-079 [CUSTOMER]: İl ve adres seçimi doğrulaması

[GitHub #119](https://github.com/kemallaydn/fac-pos-mobile/issues/119) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/CustomerOperations/CustomerAddScreen.js) · Mevcut kanıt kapısı: `crm-contract`

- **Amaç, kaynak ve UI akışı:** İl/adres seçici upstream verified reference data ve bağımlı ilçe geçişi; eski seçim yeni il ile otomatik göç etmez. Serbest adres alanı canonical kimliğe dönüşmez.
- **API, veri ve yetki:** İl/ilçe source owner/version ve backend fields onayı yok; cache verisi müşteri PII ile karışmaz. Doğrulanmış epiklik dışında schema yok.
- **Uygulama sırası:** [#117](https://github.com/kemallaydn/fac-pos-mobile/issues/117) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** İl değişimi→ilçe temiz, loading/empty, offline stale snapshot, harf/Türkçe/200% text, invalid id/foreign scope. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 120: LEG-082 [CUSTOMER]: Müşteri telefon veya kart ile arama

[GitHub #120](https://github.com/kemallaydn/fac-pos-mobile/issues/120) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/CustomerSearchModal/index.js) · Mevcut kanıt kapısı: `crm-contract`

- **Amaç, kaynak ve UI akışı:** Telefon/kart aramada ayrı kriter, maskeli sonuç, açık seçim ve timeout'ta önceki müşteri yok. #117 authorization ve #123 seller ile role’leri karıştırma.
- **API, veri ve yetki:** Backend query permission/purpose/min chars/masking approved before API wiring; tam telefon/kart payload loglama yok, salt okunur query.
- **Uygulama sırası:** [#117](https://github.com/kemallaydn/fac-pos-mobile/issues/117) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Duplicate/multi, normalizasyon onaylı, stale search, opt-out/deny, store switch ve nonmatching response; synthetic stale scenario. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 121: LEG-083 [CUSTOMER]: Müşteri şifre teyidi ve kilit kuralları

[GitHub #121](https://github.com/kemallaydn/fac-pos-mobile/issues/121) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/CustomerSearchByPasswordModal/index.js) · Mevcut kanıt kapısı: `crm-contract`

- **Amaç, kaynak ve UI akışı:** Eski müşteri parola teyidini yeni backend OTP/verification policy diye varsayma. Mobile yalnız açık intent, deneme sayısı veya kilit durumunu server'a bırak.
- **API, veri ve yetki:** Sır sadece ephemeral; log/cache/veri aktarımı yok. Parola/OTP endpoint ve persistence yeni contract olmadan tanımlanmaz; brute forcing yok.
- **Uygulama sırası:** [#117](https://github.com/kemallaydn/fac-pos-mobile/issues/117), [#120](https://github.com/kemallaydn/fac-pos-mobile/issues/120) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Başarı, yetki yok, session expired, kilit süresi server authority, cancel, timeout; aynı token ile iki işlem yapılamaz fixture. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 122: LEG-084 [CUSTOMER]: Satış içinden hızlı müşteri ekleme

[GitHub #122](https://github.com/kemallaydn/fac-pos-mobile/issues/122) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/AddCustomerModal/index.js) · Mevcut kanıt kapısı: `crm-contract`

- **Amaç, kaynak ve UI akışı:** Satıştan hızlı müşteri oluşturma ayrı scope-bound form akışı; cancel/bekleme Kasa identity basket'ı bozmamalı, explicit kişi attach ancak doğrulanmış server id.
- **API, veri ve yetki:** Müşteri yazma ve sepet/receipt için ayrı permission, Backend duplicate/idempotency policy; offline kuyruk amaç/retention onaysız yok.
- **Uygulama sırası:** [#85](https://github.com/kemallaydn/fac-pos-mobile/issues/85), [#118](https://github.com/kemallaydn/fac-pos-mobile/issues/118), [#120](https://github.com/kemallaydn/fac-pos-mobile/issues/120) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Başarı/duplicate/retry, partial input, network lost after commit, basket store switch; UI ilk response'u yeni sepete bağlamaz. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 123: LEG-085 [CUSTOMER]: Satıcı arama ve seçim modalı

[GitHub #123](https://github.com/kemallaydn/fac-pos-mobile/issues/123) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/SellerSearchModal/index.js) · Mevcut kanıt kapısı: `seller-contract`

- **Amaç, kaynak ve UI akışı:** Satıcı seçim modalını müşteri arama #120 ile birleştirme. Aktif, ilgili mağaza, yetkili satıcıları typed liste halinde seçim, iptalde no-op.
- **API, veri ve yetki:** Merchant/store seller scope, active status ve actor privilege backend; list route onaysızsa placeholder, e-posta/telefon zorunlu değil.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75), [#117](https://github.com/kemallaydn/fac-pos-mobile/issues/117) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** İsim çakışması, inactive seller, geç response/context change, boş/denied, return focus. Yanlış satıcıya commission önyargısı yok. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.
