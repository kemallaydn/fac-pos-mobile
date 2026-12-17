# FAC POS Mobile | İade, rapor ve gün sonu

[Brief dizini](README.md) · [Geliştirme standardı](../EXECUTION_QUEUE.md) · [API sözleşmeleri](../../../API_CONTRACTS.md)

Snapshot: `52609c49d04dc7db2df63558d191f4d0437a121e` · 2026-12-17. Bu doküman teknik çalışma taslağıdır. Açık issue ve güncel `main` önceliklidir. Belgeler tek başına kod/CI/cihaz kabulü değildir.

Day-sales r/o projection, mali cihaz X/Z komutu, PSP settlement ve gerçek iade ayrı işlemlerdir. Belirsiz iade iptal veya başarısız kabul edilmez.

## İnceleme ve değişiklik sınırı

- [`src/features/session/DaySalesReportPanel.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/session/DaySalesReportPanel.tsx)
- [`src/features/recovery/SaleRecoveryIndicator.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/recovery/SaleRecoveryIndicator.tsx)
- [`src/infrastructure/http/PosApiClient.ts`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/infrastructure/http/PosApiClient.ts)

Kanonik alanlar ve erişim kararları backend'e aittir. Aşağıdaki maddeler aksi belirtilmedikçe mobil tablo değişikliği talep etmez. Yeni server tablo/index, DTO ve endpoint yalnız ilgili backend contract/issue kanıtlandığında tasarlanır; bilinmeyen iş kuralı tahmin edilmez.

## Issue 124: LEG-086 [REFUND]: İade operasyonu menüsü ve geçişleri

[GitHub #124](https://github.com/kemallaydn/fac-pos-mobile/issues/124) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/RefundOperations/index.js) · Mevcut kanıt kapısı: `refund-policy`

- **Amaç, kaynak ve UI akışı:** İade menüsü ayrı route; sadece backend capability ve operator bağlamı doğrulandığında sorguya geç. Destek yoksa yanlış success/aktif ödeme butonu yok.
- **API, veri ve yetki:** Server role/scope/hardware constraints. İade transaction başlangıcı menü click’iyle otomatik yok; API/DB operation unchanged.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75), [#117](https://github.com/kemallaydn/fac-pos-mobile/issues/117) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Role denial, direct nav, terminal expiry, empty incoming evidence, Home Back; HOLD bir iade başlatmaz. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 125: LEG-087 [REFUND]: Telefon ile kontrollü iade uygunluk sorgusu

[GitHub #125](https://github.com/kemallaydn/fac-pos-mobile/issues/125) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Refund/index.js) · Mevcut kanıt kapısı: `refund-policy`

- **Amaç, kaynak ve UI akışı:** Telefon ile iade uygunluğu: masked criteria ve yalnız uygun sale proof, full transaction detail if unauthorized yok. Read-only operasyon ayrı panel.
- **API, veri ve yetki:** Backend verified eligibility filter, rollback/reconciliation refs ve non-disclosure policy; telefon loglama veya breadth fallback yok.
- **Uygulama sırası:** [#124](https://github.com/kemallaydn/fac-pos-mobile/issues/124) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Not found/denied indistinguishable when policy, multiple receipts, wrong store, stale eligibility, user cancel, timeout without second request. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 126: LEG-089 [REFUND]: İade OTP doğrulama ve başarısızlıkta release

[GitHub #126](https://github.com/kemallaydn/fac-pos-mobile/issues/126) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Refund/index.js) · Mevcut kanıt kapısı: `refund-policy`

- **Amaç, kaynak ve UI akışı:** İade OTP dialog: tek server-bound authorization attempt, tekrar yalnız server izin ve explicit user. Release işlemini provider confirmation olmadan tamamlandı sanma.
- **API, veri ve yetki:** OTP scope/TTL/attempt, verified receipt/refund id, timeout reconciliation/compensation contract onaysız; OTP logs/cache yok.
- **Uygulama sırası:** [#125](https://github.com/kemallaydn/fac-pos-mobile/issues/125) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Yanlış/süre dolmuş/duplicate/late success ve release timeout; HOLD asla kaybettirilmez; production sender yok, synthetic endpoints only. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 127: LEG-092 [REFUND]: İade bilgisi onay paneli

[GitHub #127](https://github.com/kemallaydn/fac-pos-mobile/issues/127) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/RefundInfoModal/index.js) · Mevcut kanıt kapısı: `refund-ux`

- **Amaç, kaynak ve UI akışı:** İade teyitte işlem referansı, orijinal satın alma kanıtı, miktar/tutar ve açık onay. Değişen quote invalidate; müşteri PII minimum.
- **API, veri ve yetki:** Yalnız canonical refund preview ve onaylı merchant/sale/terminal eşleşmesi; preview write değil. Rounding/limits server authority.
- **Uygulama sırası:** [#125](https://github.com/kemallaydn/fac-pos-mobile/issues/125), [#128](https://github.com/kemallaydn/fac-pos-mobile/issues/128) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Currency mismatch, stale preview/expiry, security denial, duplicate tıklama ve ekran kapanışı; submit olmadan backend yazma yok. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 128: LEG-093 [REFUND]: İade tutar ve neden seçimi modalı

[GitHub #128](https://github.com/kemallaydn/fac-pos-mobile/issues/128) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/modal-components/RefundModal/index.js) · Mevcut kanıt kapısı: `refund-policy`

- **Amaç, kaynak ve UI akışı:** İade tutar/neden seçimi: neden listesi backend tarafından; minor unit tamlık ve versioned refund balance; iptal yalnız dialog’u kapatır.
- **API, veri ve yetki:** Limit, partial vs total, resellable item, rounding ve reason allowlist repo owner kararına bağlı. No arbitrary money write or invented schema.
- **Uygulama sırası:** [#125](https://github.com/kemallaydn/fac-pos-mobile/issues/125) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** 0/negative, exact available, +1, stale limit, missing reason, cross-store ve null render; action default-off until authorized provider/fiscal. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 129: LEG-095 [REPORT]: Kasiyer X raporu ekranı

[GitHub #129](https://github.com/kemallaydn/fac-pos-mobile/issues/129) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Reports/index.js) · Mevcut kanıt kapısı: `read-only-report`

- **Amaç, kaynak ve UI akışı:** `DaySalesReportPanel.tsx` yetkili read-only toplamları aday X raporu görünümü için kaynak; X mali cihaz raporuyla backend day summary eşanlamlı değil.
- **API, veri ve yetki:** GET `/api/v1/reports/day-sales*` mevcut valid read-only. Business date/timezone, store, tender projection ve certified device X contract ayrımı.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75), [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Empty gerçek 0 vs unknown, gece sınırı ve duplicate filter generation, partial/page invalid response, unauthorized; X çıktısı için gerçek cihaz ve onay. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 130: LEG-096 [REPORT]: Gün sonu Z raporu ve yetkili kapatma

[GitHub #130](https://github.com/kemallaydn/fac-pos-mobile/issues/130) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Reports/index.js) · Mevcut kanıt kapısı: `fiscal-approval`

- **Amaç, kaynak ve UI akışı:** Z raporu yeniden çalıştırılabilen salt görüntü değil; gün sonu kapanış komutu ve sonucu ayrı, HOLD'da yeni komut yok. Mevcut backend rapor aktarımı kapanış yetkisi vermez.
- **API, veri ve yetki:** Yetkili rol, business date, fiscal device/TSM, command semantics and audit/idempotency sponsor onayı gerekli. Z counter/receipt üretme tahmini yok.
- **Uygulama sırası:** [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3), [#129](https://github.com/kemallaydn/fac-pos-mobile/issues/129), [#148](https://github.com/kemallaydn/fac-pos-mobile/issues/148) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Z twice, onay iptali, cihaz disconnect/completed-but-no-response, midnight ve backup evidence. Sertifikalı model/firmware ve operator proof olmadan inactive. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 131: LEG-098 [REPORT]: Banka ve Profilo gün sonu raporu

[GitHub #131](https://github.com/kemallaydn/fac-pos-mobile/issues/131) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Reports/index.js) · Mevcut kanıt kapısı: `device-acceptance`

- **Amaç, kaynak ve UI akışı:** Banka ve Profilo kapanış raporlarını backend day-sales summary’den ayrı label et: PSP settlement ve fiscal device state karıştırma; approved adapter read-only sonuç.
- **API, veri ve yetki:** Vendor/model ve batch/date/account context; credentials mobile formunda yok. Yazıcı işlemi #134 bağımsız. Onaysız endpoint/DB değişimi yok.
- **Uygulama sırası:** [#129](https://github.com/kemallaydn/fac-pos-mobile/issues/129), [#145](https://github.com/kemallaydn/fac-pos-mobile/issues/145) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Wrong batch, device no response, malformed status, no data, read-only refresh ve cross-merchant deny. Bir ürün sağlayıcı sonucu diğerini kapatmaz. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 132: LEG-099 [REPORT]: İstanbulkart gün sonu raporu

[GitHub #132](https://github.com/kemallaydn/fac-pos-mobile/issues/132) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Reports/index.js) · Mevcut kanıt kapısı: `device-acceptance`

- **Amaç, kaynak ve UI akışı:** İstanbulkart gün sonu ayrı provider report capability, zaman/scope sample ile; sistem total ile karşılaştırma amaçlı, geçerli kapatma değil.
- **API, veri ve yetki:** Provider route/date/batch and security prerequisites not verified; APDU/device emulation yok. No data vs zero.
- **Uygulama sırası:** [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3), [#129](https://github.com/kemallaydn/fac-pos-mobile/issues/129) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Provider mismatch/unknown, network collapse, empty, late report, date rollover, operator authorization; onaylı test terminali. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 133: LEG-100 [REPORT]: TomPay veresiye ve kredi gün sonu raporları

[GitHub #133](https://github.com/kemallaydn/fac-pos-mobile/issues/133) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Reports/index.js) · Mevcut kanıt kapısı: `tompay-contract`

- **Amaç, kaynak ve UI akışı:** TomPay veresiye/kredi gün sonu raporu iki kategori ayrımını korusun; upstream read-only evidence ile tutar/para birimi ayır. Yeni settlement başlatma yok.
- **API, veri ve yetki:** Provider classifier, day cut-off, tenant schema, role/tender join onayı gerekli; old enum rule authority değil.
- **Uygulama sırası:** [#129](https://github.com/kemallaydn/fac-pos-mobile/issues/129), [#112](https://github.com/kemallaydn/fac-pos-mobile/issues/112), [#116](https://github.com/kemallaydn/fac-pos-mobile/issues/116) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** No data vs 0; provider query timeout, incomplete batches, two types same id idempotent audit; SDK+statement evidence. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 134: LEG-101 [REPORT]: Rapor fişi yazdırma ve hata ayrımı

[GitHub #134](https://github.com/kemallaydn/fac-pos-mobile/issues/134) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Reports/index.js) · Mevcut kanıt kapısı: `printer-contract`

- **Amaç, kaynak ve UI akışı:** Rapor görüntüleme ve 'yazdır' kullanıcı seçimini ayrı kaydet; cihaz timeout raporu başarısız kılmaz. Printer status gerçek callback ile.
- **API, veri ve yetki:** #150 approved printer adapter; no automatic retry to avoid duplicate output. Verisi scope-bound, local DB yok, üretim receipt türü yetkisiz.
- **Uygulama sırası:** [#129](https://github.com/kemallaydn/fac-pos-mobile/issues/129), [#150](https://github.com/kemallaydn/fac-pos-mobile/issues/150) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Printer offline, out-of-paper, cancel, mid-job disconnect, retry explicit, duplicate text; report view unaffected and no Z command redrive. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.
