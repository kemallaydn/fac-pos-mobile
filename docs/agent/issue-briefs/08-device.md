# FAC POS Mobile | Native ve cihaz

[Brief dizini](README.md) · [Geliştirme standardı](../EXECUTION_QUEUE.md) · [API sözleşmeleri](../../../API_CONTRACTS.md)

Snapshot: `52609c49d04dc7db2df63558d191f4d0437a121e` · 2026-12-17. Bu doküman teknik çalışma taslağıdır. Açık issue ve güncel `main` önceliklidir. Belgeler tek başına kod/CI/cihaz kabulü değildir.

Fiziksel model, firmware, çalışma zamanı, vendor lisansı ve yetki kanıtını ayrı kaydet. JS/Jest, Simulator ve Android debug build birbirinin yerine geçmez.

## İnceleme ve değişiklik sınırı

- [`package.json`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/package.json)
- [`docs/LEGACY_DEVICE_SDK_MATRIX.md`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/docs/LEGACY_DEVICE_SDK_MATRIX.md)
- [`src/features/device/DeviceDiagnosticsPanel.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/device/DeviceDiagnosticsPanel.tsx)
- [`src/features/connectivity/CashierConnectivityBanner.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/connectivity/CashierConnectivityBanner.tsx)

Kanonik alanlar ve erişim kararları backend'e aittir. Aşağıdaki maddeler aksi belirtilmedikçe mobil tablo değişikliği talep etmez. Yeni server tablo/index, DTO ve endpoint yalnız ilgili backend contract/issue kanıtlandığında tasarlanır; bilinmeyen iş kuralı tahmin edilmez.

## Issue 2: POS-MOB-001: React Native CLI 0.88.1 + TypeScript gerçek native başlangıç

[GitHub #2](https://github.com/kemallaydn/fac-pos-mobile/issues/2)

- **Amaç, kaynak ve UI akışı:** Mevcut RN CLI 0.88.1/TypeScript `package.json`, lockfile ve Android/iOS scaffold'ını doğrula; yeniden scaffold etme. Android debug smoke'u exact SHA'dan, çıktının kaynağı ve checksum'ıyla belgele; açılış Kasa kabuğuna varmalı.
- **API, veri ve yetki:** Ağ ve DB sözleşmesi yok. Metro ile debug APK’nın SHA’sı eşleşsin. JDK/SDK/Gradle uyumsuzluğu ayrı, varsa signature mismatch ayrı raporlanır; kullanıcı verisi olan kurulumu kaldırma.
- **Uygulama sırası:** Listelenmiş bekleyen mobil önkoşul yok; ilgili repo ve cihaz politikası yine geçerli. Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Taze checkout Node/lockfile; TypeScript/lint/Jest, Android deploy/launch, döndürme ve reload; yalnız simulator/JS başarıları Android kabulü sayılmaz. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 3: POS-MOB-002: POS cihaz SDK uyumluluk ve donanım matrisi

[GitHub #3](https://github.com/kemallaydn/fac-pos-mobile/issues/3)

- **Amaç, kaynak ve UI akışı:** `docs/LEGACY_DEVICE_SDK_MATRIX.md` envanterini model+firmware, ABI, min/target, izin, Java/Kotlin ve RN köprü sınırı bazında tamamla. TechPos/Profilo/SoftPos/DB/TRX/Campaign/Lookup/Tardis için aktif desteği kanıt görmeden işaretleme.
- **API, veri ve yetki:** Her cihazda izole adapter; imzalı sağlayıcı dokümanı, lisans ve dağıtım şartı olmadan SDK/binary veya cihaz komutu ekleme. Veri/endpoint değişikliği yok.
- **Uygulama sırası:** [#2](https://github.com/kemallaydn/fac-pos-mobile/issues/2) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Model başına fail-closed disconnect/restart/duplike callback smoke; scanner/print test fişi ödeme kanıtı değildir. Lisans/PCI ve model onayı eksiği ayrı kaydedilir. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 145: LEG-120 [DEVICE]: Profilo eşleştirme oluşturma/silme ve bağlantı testi

[GitHub #145](https://github.com/kemallaydn/fac-pos-mobile/issues/145) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Settings/Small/ProfiloSettings.js) · Mevcut kanıt kapısı: `vendor-sdk`

- **Amaç, kaynak ve UI akışı:** Profilo eşleştirme görünümünde yarat/kaldır/test readiness ayrı; cihaz kimliği typed server mapping ve model/firmware matched. Legacy SDK install yok.
- **API, veri ve yetki:** Approved model/role pairing contract, authenticated connection; PIN/credentials persistent logs yok. Pairing not payment evidence.
- **Uygulama sırası:** [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3), [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Unknown/duplicate model, offline, confirmed unpair, restore after restart, wrong terminal deny; physical test lab and authorized vendor SDK. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 146: LEG-121 [DEVICE]: Cihaz ağ durumu ve yeniden bağlanma göstergesi

[GitHub #146](https://github.com/kemallaydn/fac-pos-mobile/issues/146) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js) · Mevcut kanıt kapısı: `physical-device`

- **Amaç, kaynak ve UI akışı:** DeviceDiagnosticsPanel ve CashierConnectivityBanner ile backend network 'UP' ve bağımsız cihaz bağlantı kanıtını farklı göster; yeniden bağlanma eylemi sadece read-only health probe.
- **API, veri ve yetki:** Device transport health vendor boundary; no bridge/role behavior assumed. Retry connection ack parasal işlem değildir, no automatic transaction replay.
- **Uygulama sırası:** [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3), [#145](https://github.com/kemallaydn/fac-pos-mobile/issues/145) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** UP/network down but device connected, device offline while backend UP, stale event after detach/scope swap, accessibility text; real-device sample. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 147: LEG-123 [DEVICE]: TechPos soket satır iptal komutu

[GitHub #147](https://github.com/kemallaydn/fac-pos-mobile/issues/147) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/KeyPad.js) · Mevcut kanıt kapısı: `physical-device`

- **Amaç, kaynak ve UI akışı:** TechPos satır iptal komutu yalnız onaylı protocol ve committed action history ile; test olmadan vendor socket action wired değil. Mutasyon completion ayrı status.
- **API, veri ve yetki:** Vendor signed command/response and role, transaction ref and idempotency. Client arbitrary socket destinations/credentials no. No direct production command.
- **Uygulama sırası:** [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3), [#87](https://github.com/kemallaydn/fac-pos-mobile/issues/87) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Test simulator Unknown/cancel duplicated/late ACK and denied cross-terminal; protected real terminal sandbox/device proof. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 148: LEG-124 [DEVICE]: TechPos/Profilo/Paycore gün sonu cihaz komutları

[GitHub #148](https://github.com/kemallaydn/fac-pos-mobile/issues/148) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Reports/index.js) · Mevcut kanıt kapısı: `physical-device`

- **Amaç, kaynak ve UI akışı:** Z/gün sonu device command rapor okumadan ayrı named capability, explicit confirmation. TechPos/Profilo/Paycore interchangeable değil; ayrı adapters planla.
- **API, veri ve yetki:** Vendor spec/model/fiscal authority and signed sandbox; day cut-off/store scope/transaction reconciliation. Send only approved typed active bridge, default-off.
- **Uygulama sırası:** [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3), [#145](https://github.com/kemallaydn/fac-pos-mobile/issues/145) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Durum query/dedupe between reconnect, duplicate command, battery/power loss, late report, clock crossing. Test fixture device and CFF. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 149: LEG-125 [DEVICE]: Cihaz türüne göre ayar görünümü

[GitHub #149](https://github.com/kemallaydn/fac-pos-mobile/issues/149) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Settings/Small/index.js) · Mevcut kanıt kapısı: `physical-device`

- **Amaç, kaynak ve UI akışı:** `DeviceDiagnosticsPanel` ve mevcut AppShell settings: sadece verified profile'ı göster; model bilinmiyorsa nötr r/o destek görünümü. Sahte native erişim kutusu yok.
- **API, veri ve yetki:** Device registry/role authorization verified where available; local UI preferences only; credentials and identity policy separate. Need contract before configuration writes.
- **Uygulama sırası:** [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3), [#146](https://github.com/kemallaydn/fac-pos-mobile/issues/146) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Unsupported model/firmware, stale selection, invalid config, hidden sensitive detail, dark and font scale; no hardware enable by display. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 150: LEG-126 [DEVICE]: Termal fiş yazıcı çıktısı ve geri bildirim

[GitHub #150](https://github.com/kemallaydn/fac-pos-mobile/issues/150) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/OrderSalesDetail.js) · Mevcut kanıt kapısı: `printer-contract`

- **Amaç, kaynak ve UI akışı:** Termal çıktı `PrinterAdapter` hedefi öneri, mevcut #163 tanı görünümü proof değil. İmzalı fixture'dan bir test fişi ve ayrı printer status; mali fiş issued server/provider authority.
- **API, veri ve yetki:** Model protocol/print capability, font/cut, legitimate duplicate policy, no sensitive lines. No DB/production printer command until accepted.
- **Uygulama sırası:** [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3), [#108](https://github.com/kemallaydn/fac-pos-mobile/issues/108) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Offline/out of paper, Unicode/line wrapping, restart mid-job, explicit reprint marker, duplicate callback; supported device/firmware proof. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 151: LEG-127 [DEVICE]: Fiziksel barkod okuyucu zamanlama ve tekrar koruması

[GitHub #151](https://github.com/kemallaydn/fac-pos-mobile/issues/151) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/PriceLookup/index.js) · Mevcut kanıt kapısı: `physical-device`

- **Amaç, kaynak ve UI akışı:** Fiziksel HID ve SDK scanner'ı ayrı doğrula; #78 capture/focus/duplicate guard üzerine gerçek çevrim. Bir scan, bir scoped lookup, başka screen writes yok.
- **API, veri ve yetki:** Transport/permission and device model compatibility. Endpoint mevcut kimlik lookup, binary yok. Late frame/source after detach ignored.
- **Uygulama sırası:** [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3), [#78](https://github.com/kemallaydn/fac-pos-mobile/issues/78) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** USB/Bluetooth if targeted, 0-prefix, Enter suffix, 2 hızlı farklı barkod, scanner disconnect, background cycle, accessibility/manual fallback. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 152: LEG-129 [DEVICE]: Operatör ayarları ve yönetici şifresi

[GitHub #152](https://github.com/kemallaydn/fac-pos-mobile/issues/152) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Settings/Small/OtherSettings.js) · Mevcut kanıt kapısı: `reviewed-rbac`

- **Amaç, kaynak ve UI akışı:** Operatör ayarları, yönetici onayı ve cihaz permission ayrımını yaz. Mevcut `PosNavigationMenu`/roster read-only, shared management password ekleme.
- **API, veri ve yetki:** Admin override role-bound server decision or signed device policy; identity secret store and audit approved. No default/master password.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75), [#149](https://github.com/kemallaydn/fac-pos-mobile/issues/149) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Role expiry, incorrect input/rate-limited, cancel, two operators shared hardware, device logout; no sensitive log or elevated settings from local toggle. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.
