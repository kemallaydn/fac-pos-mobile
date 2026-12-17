# FAC POS Mobile | Fiyat, kampanya ve ödeme

[Brief dizini](README.md) · [Geliştirme standardı](../EXECUTION_QUEUE.md) · [API sözleşmeleri](../../../API_CONTRACTS.md)

Snapshot: `52609c49d04dc7db2df63558d191f4d0437a121e` · 2026-12-17. Bu doküman teknik çalışma taslağıdır. Açık issue ve güncel `main` önceliklidir. Belgeler tek başına kod/CI/cihaz kabulü değildir.

Bu yüzeylerin bulunması gerçek checkout yetkisi vermez. Sunucu quote ve canonical minor units, sonrasında sertifikalı sağlayıcı ve mali kabul gerekir. UNKNOWN'da otomatik parasal retry yok.

## İnceleme ve değişiklik sınırı

- [`src/infrastructure/http/PosApiClient.ts`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/infrastructure/http/PosApiClient.ts)
- [`src/features/cashier/CashierOverview.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/cashier/CashierOverview.tsx)
- [`src/features/recovery/SaleRecoveryIndicator.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/recovery/SaleRecoveryIndicator.tsx)

Kanonik alanlar ve erişim kararları backend'e aittir. Aşağıdaki maddeler aksi belirtilmedikçe mobil tablo değişikliği talep etmez. Yeni server tablo/index, DTO ve endpoint yalnız ilgili backend contract/issue kanıtlandığında tasarlanır; bilinmeyen iş kuralı tahmin edilmez.

## Issue 96: LEG-040 [PRICE]: Kampanya detay ve seçim paneli

[GitHub #96](https://github.com/kemallaydn/fac-pos-mobile/issues/96) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/CampaignModal/index.js) · Mevcut kanıt kapısı: `verified-offer`

- **Amaç, kaynak ve UI akışı:** Kampanya detay/seçimi için Legacy Promotion akışını araştır; iç POS kampanya read-only modeli yoksa yalnız disabled tasarım/evidence kaydı.
- **API, veri ve yetki:** Eligibility, sürüm, expiry, mağaza, sepet kimliği ve fiyat etkisi backend onayıyla; istemci indirim hesaplamaz. Eski provider fiyat alanı yeni POS yetkisi değil.
- **Uygulama sırası:** [#89](https://github.com/kemallaydn/fac-pos-mobile/issues/89), [#327](https://github.com/kemallaydn/fac-pos-mobile/issues/327) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Empty, excluded, expired, iki teklif ve değişen sepet; yalnız kayıtlı canonical quote etkisi varsa sonuç görünür. İstemci sezgisiyle fiyat düşmemeli. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 97: LEG-041 [PRICE]: Ödeme kampanyası seçim paneli

[GitHub #97](https://github.com/kemallaydn/fac-pos-mobile/issues/97) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/PaymentCampaignModal/index.js) · Mevcut kanıt kapısı: `verified-offer`

- **Amaç, kaynak ve UI akışı:** Ödeme yöntemine bağlı kampanyayı ürün indiriminden ayır; onaylı yeni quote gelmeden payment picker’ı değiştirme.
- **API, veri ve yetki:** Server eligibility/quote revizyonu, combined rule ve payment rule onayı yok. Eski promo kodunu doğrudan taşıma. API/DB partner kararı.
- **Uygulama sırası:** [#96](https://github.com/kemallaydn/fac-pos-mobile/issues/96), [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100), [#103](https://github.com/kemallaydn/fac-pos-mobile/issues/103) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Method değişimi, expiry, başarısız repricing, stale old quote; UNKNOWN/HOLD’da seçim veya idempotency reset ile işlem başlatılmaz. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 98: LEG-043 [PAY]: Telefon ödeme ekranı ve yöntem seçimi

[GitHub #98](https://github.com/kemallaydn/fac-pos-mobile/issues/98) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/Small/index.js) · Mevcut kanıt kapısı: `payment-sandbox`

- **Amaç, kaynak ve UI akışı:** Telefon ödeme kabuğu için approved checkout state: yöntem, bakiye, duruma göre disabled, tek aktif intent; mevcut Kasa içinde gerçek ödeme yok.
- **API, veri ve yetki:** Sunucu canonical quote, kapsam ve destekli yöntem listesi gerekir. Ödeme ve satış state ayrı; provider/charge endpointi onaysız eklenmez.
- **Uygulama sırası:** [#89](https://github.com/kemallaydn/fac-pos-mobile/issues/89), [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** 360–480dp klavye, large text, Back, duplicate intent, revoked scope ve UNKNOWN; ödeme sandbox kanıtı olmayan yöntem görünse bile aksiyon disabled. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 99: LEG-044 [PAY]: Tablet ödeme ekranı ve hızlı tuşlar

[GitHub #99](https://github.com/kemallaydn/fac-pos-mobile/issues/99) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/Tablet/index.js) · Mevcut kanıt kapısı: `payment-sandbox`

- **Amaç, kaynak ve UI akışı:** Tablet ödeme ekranı #98 ile aynı state/service; geniş düzende yöntem, kalan tutar, accessible hızlı tuşlar. Telefon/tablet için finans kuralı fork etme.
- **API, veri ve yetki:** Aynı quote/merchant/store/terminal ve server method policy; hızlı tuşlar yalnız değer adayları, otomatik charge yok. Yeni DB yok.
- **Uygulama sırası:** [#93](https://github.com/kemallaydn/fac-pos-mobile/issues/93), [#98](https://github.com/kemallaydn/fac-pos-mobile/issues/98), [#156](https://github.com/kemallaydn/fac-pos-mobile/issues/156) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** 768/1100/1280 dp ve 200% font; duplicate tıklama, ayrı layout switch, expiry, loading/dont enable, seçilmeyen yöntem. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 100: LEG-045 [PAY]: Tam ve parçalı ödeme kalan tutar hesabı

[GitHub #100](https://github.com/kemallaydn/fac-pos-mobile/issues/100) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/utils.js) · Mevcut kanıt kapısı: `money-policy`

- **Amaç, kaynak ve UI akışı:** Ödeme planında tüm/parçalı tutar ve kalan canonical minor units; yalnız tasdikli ödeme satırlarını düş ve pending/UNKNOWN'u ayrı tut. Para yüzeylerini UI modeli ve provider adaptörden ayır.
- **API, veri ve yetki:** Currency/scale, rounding, order, max entries, partial eligibility ve idempotency backend kontratı gerektirir. Negatif bakiye veya JS float yok; mobil para tablosu yok.
- **Uygulama sırası:** [#89](https://github.com/kemallaydn/fac-pos-mobile/issues/89), [#327](https://github.com/kemallaydn/fac-pos-mobile/issues/327) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Eşit/toplam-altı, birden fazla yöntem, currency mismatch, timeout sonrası belirsiz, tekrar ve version değişimi; server kalanla exact karşılaştır. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 101: LEG-046 [PAY]: Nakit ödeme ve para üstü hesabı

[GitHub #101](https://github.com/kemallaydn/fac-pos-mobile/issues/101) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/utils.js) · Mevcut kanıt kapısı: `cash-policy`

- **Amaç, kaynak ve UI akışı:** Nakit tahsilat ve para üstü gösterimi için onaylı quote + tendered amount; nakit preview ile tahsilat/fiş kaydını ayır.
- **API, veri ve yetki:** Para üstü ve cash rounding policy backend/fiskal onay verir. Pozitif kalanla eksi para üstü geçerli değil; cihaz makbuzu satış otoritesi değildir.
- **Uygulama sırası:** [#98](https://github.com/kemallaydn/fac-pos-mobile/issues/98), [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100), [#105](https://github.com/kemallaydn/fac-pos-mobile/issues/105) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Exact/over/under nakit, decimal ve iki kez submit, fiş hatası satıştan bağımsız; test sandbox ve gerçek uyum kanıtı olmadan live kapalı. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 102: LEG-047 [PAY]: Kart ödemesi başlatma ekranı ve onay belgesi

[GitHub #102](https://github.com/kemallaydn/fac-pos-mobile/issues/102) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/utils.js) · Mevcut kanıt kapısı: `psp-contract`

- **Amaç, kaynak ve UI akışı:** Kart ödeme başlatmayı vendor adapter’a ayır; beklemede tek intent; sale confirmed ancak server+processor kanıtıyla. Onay belgesi bulunmadığında HOLD/UNKNOWN.
- **API, veri ve yetki:** İmzalı PSP sözleşmesi, terminal/model ve idempotency/recovery map gerekli. PAN, CVV, merchant key/readable makbuz loglanmaz. New API/DB belirlenmeden SDK production wiring yok.
- **Uygulama sırası:** [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3), [#98](https://github.com/kemallaydn/fac-pos-mobile/issues/98), [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Simulated decline/success/timeout, provider callback geç ve çift, app yeniden başlatma, iptal/sonuç yarışı; retry yeni tahsilat değil, status reconciliation. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 103: LEG-048 [PAY]: Diğer ödeme türü seçimi

[GitHub #103](https://github.com/kemallaydn/fac-pos-mobile/issues/103) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/utils.js) · Mevcut kanıt kapısı: `payment-policy`

- **Amaç, kaynak ve UI akışı:** Diğer ödeme yöntemlerinde `utils.js` enum’larını legacy kanıtı olarak sakla; kabul edilmiş capability ve merchant/terminal yöntem listesi olmadan aktif seçim yok.
- **API, veri ve yetki:** Backend stable display/method ids, approved adapter and rules. Legacy enum unknown ise disabled, sayısal eşleme tahmini yok; Hopi çelişkisi #115.
- **Uygulama sırası:** [#98](https://github.com/kemallaydn/fac-pos-mobile/issues/98), [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100), [#115](https://github.com/kemallaydn/fac-pos-mobile/issues/115) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Gizli/eksik/unsupported yöntem, method changer state reset, UNKNOWN ve revocation; EFT/çek/sadakat gerçek işlem için ayrı policy. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 104: LEG-049 [PAY]: Sıfır tutarlı belge tamamlama davranışı

[GitHub #104](https://github.com/kemallaydn/fac-pos-mobile/issues/104) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/utils.js) · Mevcut kanıt kapısı: `fiscal-policy`

- **Amaç, kaynak ve UI akışı:** Sıfır tutarı 'yeni ödeme yap' veya 'satışı bedava kapat' diye yorumlama. Zero-balance read-only state ayrı ve doğrulanmış belge finalization beklenir.
- **API, veri ve yetki:** 0 tutarın legal/operational kriteri, free item/discount/rounding ve receipt kuralı yetkili policy; server no-charge final command yoksa ödeme mümkün değil.
- **Uygulama sırası:** [#96](https://github.com/kemallaydn/fac-pos-mobile/issues/96), [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100), [#108](https://github.com/kemallaydn/fac-pos-mobile/issues/108) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Exact 0, scale rounding to 0 ve yanlış currency, 0'a inen pending payment, duplicate finish; kayıt yalnız doğrulanmış ledger sonucu geldiğinde final. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 105: LEG-050 [PAY]: Kalan tutarı aşan ödeme doğrulaması

[GitHub #105](https://github.com/kemallaydn/fac-pos-mobile/issues/105) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/utils.js) · Mevcut kanıt kapısı: `money-policy`

- **Amaç, kaynak ve UI akışı:** Kalanı aşma kontrolünü yöntem bazında açıkla; sadece onaylı nakit over-tender change, kart ve diğer yöntemlerde aşım ayrı allowed kural varsa. UI preview sunucu kararı değil.
- **API, veri ve yetki:** Integer minor units, quote budget/currency/version, provider response ambiguity; backend validation hata kodunu typed göster, aşımı keserek yollama.
- **Uygulama sırası:** [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** exact, +1 minor unit, -1, overflow/unsupported decimal, partial rollback; no provider call on invalid form. Backend sınır regresyonu ayrı. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 106: LEG-057 [PAY]: Ödeme satırını silme ve karşı işlem ön koşulu

[GitHub #106](https://github.com/kemallaydn/fac-pos-mobile/issues/106) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/utils.js) · Mevcut kanıt kapısı: `payment-reconciliation`

- **Amaç, kaynak ve UI akışı:** Ödeme satırı silme, tamamlanmamış seçimden vazgeçme ile settle edilmiş ödemenin reversal karşı işlemini ayır. UI sadece canonical status ile refresh.
- **API, veri ve yetki:** Provider approval/reversal, operator authorization, audit and idempotency required; UNKNOWN satırı silinmiş göstermeme. Onaysız API/schema yok.
- **Uygulama sırası:** [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100), [#102](https://github.com/kemallaydn/fac-pos-mobile/issues/102) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** pending/confirmed/declined/UNKNOWN, reversal reddi ve reply kaybı, çift tık, refresh/restart; rollback eşlenmeden total eski state’i kaybetmez. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 107: LEG-060 [PAY]: Ödeme form modalı maskeleme ve teyit

[GitHub #107](https://github.com/kemallaydn/fac-pos-mobile/issues/107) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/PaymentFormModal/index.js) · Mevcut kanıt kapısı: `payment-ux`

- **Amaç, kaynak ve UI akışı:** Ödeme formu yalnız yetkili yöntemin gerekli alanlarını üretir; QA synthetic maske. Kart bilgisi yerine izinli provider device flow; confirmation displayed quote revision bağlamında.
- **API, veri ve yetki:** PCI/PII gate, secret event/log yok. Onaysız form field/endpoint yok; broker token or device receive only after approved contract.
- **Uygulama sırası:** [#98](https://github.com/kemallaydn/fac-pos-mobile/issues/98), [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100), [#102](https://github.com/kemallaydn/fac-pos-mobile/issues/102) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Teyit geri, lock/screen capture ayrımı, stale timer/revision, accessibility label sensitive değer okumaz; 401, timeout ve duplicate charge test. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 108: LEG-061 [PAY]: Satış tamamlandı ekranı ve işlem referansı

[GitHub #108](https://github.com/kemallaydn/fac-pos-mobile/issues/108) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/OrderSalesDetail.js) · Mevcut kanıt kapısı: `verified-sale`

- **Amaç, kaynak ve UI akışı:** Satış tamamlandı ekranını provider 'success' sinyali değil, server canonical confirmed sale + işlem ref ile göster. Recovery/read-only panel etkileşimi var; receipt ayrı durum.
- **API, veri ve yetki:** Yetkili backend status/read only kanıt, verified reference/terminal, receipt state ve idempotency ayrı. Stale native olayla tamamlandı ekranı yok.
- **Uygulama sırası:** [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100), [#102](https://github.com/kemallaydn/fac-pos-mobile/issues/102), [#158](https://github.com/kemallaydn/fac-pos-mobile/issues/158) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Başarı, HOLD, UNKNOWN, missing ref, fiş başarısız ama satış geçerli, restart+reload; re-charge button yok. Gerçek işlem sandbox/authority onayı gerekir. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 109: LEG-062 [PAY]: Fiş QR/SMS/e-posta paylaşımı

[GitHub #109](https://github.com/kemallaydn/fac-pos-mobile/issues/109) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/OrderSalesDetail.js) · Mevcut kanıt kapısı: `receipt-provider`

- **Amaç, kaynak ve UI akışı:** Makbuz paylaşımı yalnız yetkili ve doğrulanmış receipt üzerinden QR/SMS/e-posta; otomatik outbound ve açık PII yok. Komut yolu kullanıcı seçip teyit edince.
- **API, veri ve yetki:** Yasal paylaşım çerçevesi, hedef doğrulaması, URL TTL ve allowed sender onaylı değilse ekran disabled. QR client’tan uydurma receipt numarası taşımaz.
- **Uygulama sırası:** [#108](https://github.com/kemallaydn/fac-pos-mobile/issues/108), [#138](https://github.com/kemallaydn/fac-pos-mobile/issues/138) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** QR offline/expired, kullanıcı iptali, yanlış hedef/permission deny, provider timeout on-share; duruma göre tekrar yalnız açık kullanıcı intent; synthetic staging. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.
