# FAC POS Mobile | Oturum, mağaza ve terminal

[Brief dizini](README.md) · [Geliştirme standardı](../EXECUTION_QUEUE.md) · [API sözleşmeleri](../../../API_CONTRACTS.md)

Snapshot: `52609c49d04dc7db2df63558d191f4d0437a121e` · 2026-12-17. Bu doküman teknik çalışma taslağıdır. Açık issue ve güncel `main` önceliklidir. Belgeler tek başına kod/CI/cihaz kabulü değildir.

Kimliği backend ispatlar. UI merchant/store/terminal scope'a göre fail-closed. Token veya provider bilgisi dokümana yazılmaz.

## İnceleme ve değişiklik sınırı

- [`src/features/session/PosSessionPanel.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/session/PosSessionPanel.tsx)
- [`src/features/session/CashierScopeStrip.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/session/CashierScopeStrip.tsx)
- [`src/features/session/usePosSessionExpiry.ts`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/session/usePosSessionExpiry.ts)
- [`src/features/terminal/eligibleTerminalUseCase.ts`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/terminal/eligibleTerminalUseCase.ts)
- [`src/features/terminal/terminalScopeModel.ts`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/terminal/terminalScopeModel.ts)

Kanonik alanlar ve erişim kararları backend'e aittir. Aşağıdaki maddeler aksi belirtilmedikçe mobil tablo değişikliği talep etmez. Yeni server tablo/index, DTO ve endpoint yalnız ilgili backend contract/issue kanıtlandığında tasarlanır; bilinmeyen iş kuralı tahmin edilmez.

## Issue 73: LEG-001 [AUTH]: Kasiyer giriş ekranı ve hata durumları

[GitHub #73](https://github.com/kemallaydn/fac-pos-mobile/issues/73) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Login/index.js) · Mevcut kanıt kapısı: `verified-identity`

- **Amaç, kaynak ve UI akışı:** `PosSessionPanel.tsx`, `usePosSessionExpiry.ts` ve `PosApiClient.ts` mevcut giriş sınırı; çakışan giriş isteği veya geç dönen kimliği yeni oturuma bağlama.
- **API, veri ve yetki:** Mevcut POST `/api/v1/auth/password-login`; sonra GET `/api/v1/auth/me` ve `/api/v1/auth/context`. Kullanıcı+merchant/store doğrulanmadan Kasa yetkisi yok. Şifre ve token loglanmaz; mobil DB değişmez.
- **Uygulama sırası:** Listelenmiş bekleyen mobil önkoşul yok; ilgili repo ve cihaz politikası yine geçerli. Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Boş alan, geçersiz sır, 401/403, ağ/timeout, ikinci tıklama, farklı kullanıcıya geçiş; hata sunucu cevabından türetilir, kısa ve Türkçe. Staging test hesabıyla rol/şube doğrula. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 74: LEG-004 [AUTH]: Terminal lisans anahtarı ve etkinleştirme ekranı

[GitHub #74](https://github.com/kemallaydn/fac-pos-mobile/issues/74) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Verification/index.js) · Mevcut kanıt kapısı: `vendor-licence`

- **Amaç, kaynak ve UI akışı:** Legacy Verification ekranı yalnız davranış kanıtı. Yeni kuruluma etkinleştirme/lisans bilgisi eklemek için #3'ün onaylı cihaz/model ve sözleşmesini bekle; `PosSessionPanel` içine sahte lisans durumu koyma.
- **API, veri ve yetki:** Lisans endpointi, device id, saklama/şifreleme, aktivasyon/iptal ve süre politikası teyitsiz. Sır yalnız onaylı OS güvenli deposunda; log/cache/ekran görüntüsü yok. Mobil DB/API tanımlanmayacak.
- **Uygulama sırası:** [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3), [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Eksik/iptal/expired, tekrar aktivasyon, offline/restart ve yanlış terminal senaryoları; dokümandaki vendor lisansı + test tezgâhı kabulü olmadan buton kapalı. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 75: LEG-006 [AUTH]: Kasiyer mağaza ve terminal bağlamı görünürlüğü

[GitHub #75](https://github.com/kemallaydn/fac-pos-mobile/issues/75) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js) · Mevcut kanıt kapısı: `verified-scope`

- **Amaç, kaynak ve UI akışı:** `CashierScopeStrip.tsx`, `cashierScopeModel.ts`, `terminalScopeModel.ts`: server-returned merchant/store ve listeden seçilen terminali maskele, yabancı veya süresi geçmiş bağlamı anında kaldır.
- **API, veri ve yetki:** GET `/api/v1/auth/context` ve `/api/v1/terminals/eligible`; yalnız aktif kapsamda gelen terminal kodu gösterilir, elle ID girişi yetki değil. DB değişmez.
- **Uygulama sırası:** [#73](https://github.com/kemallaydn/fac-pos-mobile/issues/73), [#177](https://github.com/kemallaydn/fac-pos-mobile/issues/177) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Boş yetki, aynı isimli farklı mağaza, store switch, expiry ve eski terminal callback’inde gösterim yok; rol/mağaza çiftinde gerçek staging kontrolü. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 76: LEG-007 [AUTH]: Kasiyer güvenli çıkış ve açık iş uyarısı

[GitHub #76](https://github.com/kemallaydn/fac-pos-mobile/issues/76) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js) · Mevcut kanıt kapısı: `session-recovery`

- **Güncel kaynak kanıtı, yeniden geliştirme değil:** [Leg007SafeManualLogout](https://github.com/kemallaydn/fac-pos-mobile/blob/main/__tests__/Leg007SafeManualLogout.test.tsx) mevcut kimlik sepetini koruyan elle çıkış teyidini, duplicate press, remote failure ve stale prompt'u test eder; kalıcı mali UNKNOWN/HOLD ve gerçek revocation kabulü ayrı.
- **Amaç, kaynak ve UI akışı:** `PosAppShell.tsx` oturum/draft scope'unu, `IdentityDraftPanel` ve `SaleRecoveryIndicator` açık iş durumlarını incele. Çıkışta müşteri verisini gizle; bekleyen iş uyarısı önce not edilmeli, mali mutasyon önerilmez.
- **API, veri ve yetki:** Mevcut POST `/api/v1/auth/logout`; bağlantı yoksa UI fail closed. Sunucudaki taslak veya belirsiz finans işini yerelde temizleme, otomatik iptal/yeniden ödeme çağrısı yok. Açık işin çıkışı engellemesi mi yalnız uyarı mı ürün kararı.
- **Uygulama sırası:** [#73](https://github.com/kemallaydn/fac-pos-mobile/issues/73), [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Oturum süresi, çıkış timeout’u, iki tık ve geri navigasyon; başka kullanıcı eski satır/kanıt göremez. Tekrar girişte yetkili read-only durum ve gerekirse manuel uzlaşma. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 177: POS-REF-001: Kasa ve Fiyat Gör terminal doğrulama akışını ortak use-case'e taşı

[GitHub #177](https://github.com/kemallaydn/fac-pos-mobile/issues/177)

- **Amaç, kaynak ve UI akışı:** Main’de `createEligibleTerminalLoader`, `useEligibleTerminalState`, `useTerminalSelectionEpoch` ve `useTerminalScopedNotice` iki yüzeyde var. Duplicate terminal refactor açma; #181 ve sonraki PR kanıtlarını doğrulayıp kalan device/staging scope matrisi yaz.
- **API, veri ve yetki:** Eligible list scope merchant/store/terminal and origin; selection only server list, GET `/api/v1/terminals/eligible`; no direct binding/SDK upgrade. Mobil DB yok.
- **Uygulama sırası:** Listelenmiş bekleyen mobil önkoşul yok; ilgili repo ve cihaz politikası yine geçerli. Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Cross-screen selection, origin/base URL change, expired context, rerender/unmount and same-commit staged both screens. Store A response can't set store B. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.
