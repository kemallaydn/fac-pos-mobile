# FAC POS Mobile | Kasiyer deneyimi, erişilebilirlik ve destek

[Brief dizini](README.md) · [Geliştirme standardı](../EXECUTION_QUEUE.md) · [API sözleşmeleri](../../../API_CONTRACTS.md)

Snapshot: `52609c49d04dc7db2df63558d191f4d0437a121e` · 2026-12-17. Bu doküman teknik çalışma taslağıdır. Açık issue ve güncel `main` önceliklidir. Belgeler tek başına kod/CI/cihaz kabulü değildir.

Erişilebilir UI ve görüntülenen bir durum ödeme/fiş yetkisi sağlamaz. Kabulde görsel, input odak ve donanım bağımsız doğrulanır.

## İnceleme ve değişiklik sınırı

- [`src/features/cashier/CashierWorkspace.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/cashier/CashierWorkspace.tsx)
- [`src/features/cashier/CashierKeyboardAwareDock.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/cashier/CashierKeyboardAwareDock.tsx)
- [`src/features/device/DeviceDiagnosticsPanel.tsx`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/device/DeviceDiagnosticsPanel.tsx)
- [`src/features/catalog/catalogLookupDurationModel.ts`](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/catalog/catalogLookupDurationModel.ts)

Kanonik alanlar ve erişim kararları backend'e aittir. Aşağıdaki maddeler aksi belirtilmedikçe mobil tablo değişikliği talep etmez. Yeni server tablo/index, DTO ve endpoint yalnız ilgili backend contract/issue kanıtlandığında tasarlanır; bilinmeyen iş kuralı tahmin edilmez.

## Issue 153: LEG-130 [UX]: Modern tablet kasa çalışma alanı ve sabit tutar özeti

[GitHub #153](https://github.com/kemallaydn/fac-pos-mobile/issues/153) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Tablet/index.js) · Mevcut kanıt kapısı: `design-qa`

- **Amaç, kaynak ve UI akışı:** Tablet CashierWorkspace, CashierOverview ve shared state ile sabit özet; sticky alan özet authoritative amount yoksa maskeli. Tek Kasa instance.
- **API, veri ve yetki:** Yalnız layout; API/DB etkisi yok. Sürüklenen alan veya shortcuts yetki sağlamaz.
- **Uygulama sırası:** [#93](https://github.com/kemallaydn/fac-pos-mobile/issues/93), [#191](https://github.com/kemallaydn/fac-pos-mobile/issues/191) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** 2/3 column width after sidebar, 768/1100/1280dp, keyboard, rotated, 200% font; draft and settled visibility correct. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 154: LEG-131 [UX]: Modern telefon kasiyer çalışma alanı

[GitHub #154](https://github.com/kemallaydn/fac-pos-mobile/issues/154) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js) · Mevcut kanıt kapısı: `design-qa`

- **Amaç, kaynak ve UI akışı:** Telefon için küçük ekranda hızlı barkod ve görünür sepet, `CashierKeyboardAwareDock`/single workspace. Mevcut desteklenen komutlar dışında favori/indirim yok.
- **API, veri ve yetki:** API/DB yok; terminal scope ve no price badge korunur. Screen focus iskeleti değişirse scanner ve Back regresyonu.
- **Uygulama sırası:** [#94](https://github.com/kemallaydn/fac-pos-mobile/issues/94), [#191](https://github.com/kemallaydn/fac-pos-mobile/issues/191) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** 360/480dp, keyboard scroll, large text/TalkBack, reachability, rotate and terminal revoke. Real phone screenshot in TR. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 155: LEG-132 [UX]: İşlem yaşam döngüsü durum şeridi

[GitHub #155](https://github.com/kemallaydn/fac-pos-mobile/issues/155) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/SalesMainHeader.js) · Mevcut kanıt kapısı: `design-qa`

- **Amaç, kaynak ve UI akışı:** Life-cycle strip'te local draft, backend verification, pending/UNKNOWN/HOLD ve authorized completion ayrı semantic words; SaleRecoveryIndicator ile hizala.
- **API, veri ve yetki:** Server recovery status enum authority. UI yalnız anlaşılır projection; durum geçişi doğrudan local DB’ye yazmaz. User not required take financial retry.
- **Uygulama sırası:** [#92](https://github.com/kemallaydn/fac-pos-mobile/issues/92) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** All enum snapshots, stale response, revoke, restart, expected post-confirmed but receipt pending; color-independent labels. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 156: LEG-133 [UX]: Erişilebilir büyük ödeme tuş takımı

[GitHub #156](https://github.com/kemallaydn/fac-pos-mobile/issues/156) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Payment/Small/PaymentKeyPad.js) · Mevcut kanıt kapısı: `design-qa`

- **Amaç, kaynak ve UI akışı:** Ödeme tuş takımı yalnız policy verified methods için; 56 dp hedef ve TalkBack label + state. Miktar/tutar/scanner keypad ayrımı korunmalı.
- **API, veri ve yetki:** Kanonik minor unit and approved exactly decimals; UI numeric no SDK calls. Checkout permission and unknown fails closed.
- **Uygulama sırası:** [#95](https://github.com/kemallaydn/fac-pos-mobile/issues/95), [#100](https://github.com/kemallaydn/fac-pos-mobile/issues/100) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** 200% text, orientation, keyboard only, decimal tr-TR, disabled amounts, cursor/paste and ctrl keys; default-off safe states. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 157: LEG-134 [UX]: Barkod girişinde scanner-first klavye odağı

[GitHub #157](https://github.com/kemallaydn/fac-pos-mobile/issues/157) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/ProductItems.js) · Mevcut kanıt kapısı: `design-qa`

- **Amaç, kaynak ve UI akışı:** Kasa ve Fiyat Gör scanner-first odak için shared useBarcodeReadIntent yanında Soft keyboard/manual toggle event ayrımı. React render yarışında eski input consumer invalid.
- **API, veri ve yetki:** Mevcut kimlik lookup; default no production writes. Dialog kapatması manuel mod restore, autoplacement on verified terminal only.
- **Uygulama sırası:** [#78](https://github.com/kemallaydn/fac-pos-mobile/issues/78), [#154](https://github.com/kemallaydn/fac-pos-mobile/issues/154) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Focus after found/not found/time-out, HID Enter timing, repeated invalid scan then normal, modal/card focus and TalkBack, Android actual keyboard. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 158: LEG-135 [UX]: Başarı/HOLD/hata fiş ekranı ayrımı

[GitHub #158](https://github.com/kemallaydn/fac-pos-mobile/issues/158) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/OrderSalesDetail.js) · Mevcut kanıt kapısı: `design-qa`

- **Güncel kaynak kanıtı, yeniden geliştirme değil:** [ReceiptOutcomePreview](https://github.com/kemallaydn/fac-pos-mobile/blob/main/src/features/receipt/ReceiptOutcomePreview.tsx) ile [Leg135ReceiptOutcomePreview](https://github.com/kemallaydn/fac-pos-mobile/blob/main/__tests__/Leg135ReceiptOutcomePreview.test.tsx) mevcut; bu read-only örnek canlı Kasa'ya bağlı değil. Staging, cihaz ve receipt provider kabulü ayrı.
- **Amaç, kaynak ve UI akışı:** Başarılı satış, HOLD ve hata için ayrı receipt state; recovery query failed diye satışı failed ilan etme. Sağlıklı ekranda exact transaction ref vardır.
- **API, veri ve yetki:** `SaleRecovery*` GET read-only evidence; printed/issued/authorized settlement ayrımı backend/device canonical, no retry charge.
- **Uygulama sırası:** [#155](https://github.com/kemallaydn/fac-pos-mobile/issues/155) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** HOLD with pending receipt, confirmed/success and print fail, declined/unknown, restart/scoped lookup and invalid ref, accessible semantics. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 159: LEG-136 [UX]: Kasiyer yetki seviyesiyle menü sadeleştirmesi

[GitHub #159](https://github.com/kemallaydn/fac-pos-mobile/issues/159) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Tablet/index.js) · Mevcut kanıt kapısı: `reviewed-rbac`

- **Amaç, kaynak ve UI akışı:** `posNavigationPolicy`/`PosNavigationMenu`: gerçek rol/capability bazlı menü; feature-level guards her route'ta, gizleme güvenlik kanıtı değil.
- **API, veri ve yetki:** Backend role matrix exact check; disabled unsupported route even direct deep link. Field visibility no semantics update; API/DB yok.
- **Uygulama sırası:** [#73](https://github.com/kemallaydn/fac-pos-mobile/issues/73), [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Verified roles incl CASHIER/AUDITOR, authorized store and no store, invalid role, session expiry and reattach; no stale menu rendered at reload. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 160: LEG-137 [UX]: Tablet/telefon erişilebilirlik ve koyu tema testi

[GitHub #160](https://github.com/kemallaydn/fac-pos-mobile/issues/160) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Settings/Tablet/index.js) · Mevcut kanıt kapısı: `design-qa`

- **Amaç, kaynak ve UI akışı:** Renk contrast, 200% font, TalkBack, reduced animation ve segmented locales; theme tokens ve 56dp touch typical cutoff. Phone/tablet ortak model.
- **API, veri ve yetki:** Görsel doğrulama; no endpoints/schema. Bilgi sadece renk olmamalı; developer tools accessible verification.
- **Uygulama sırası:** [#153](https://github.com/kemallaydn/fac-pos-mobile/issues/153), [#154](https://github.com/kemallaydn/fac-pos-mobile/issues/154), [#159](https://github.com/kemallaydn/fac-pos-mobile/issues/159) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** 360/480/768/1100/1280 dp, light/dark, Turkish long text, label collision/scan keyboard, TalkBack follow. Hardware needed separate. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 161: LEG-139 [OPER]: Ağ kopması banner ve güvenli yeniden deneme

[GitHub #161](https://github.com/kemallaydn/fac-pos-mobile/issues/161) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Small/index.js) · Mevcut kanıt kapısı: `staging-e2e`

- **Amaç, kaynak ve UI akışı:** CashierConnectivityBanner/ReadOnlyIdentityNetworkNotice: offline/UP/timeout ayrı ve yalnız kullanıcı seçerse exact same read-only filter retry. Recovery financial retry farklı ve kapalı.
- **API, veri ve yetki:** No broad fallback, no mutation replay; secure status uses verified scope and mounted screen current query. Offline değilken prior stale notice cleared.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75), [#77](https://github.com/kemallaydn/fac-pos-mobile/issues/77) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Timeout→wifi back, timeout on page 2→manual page 0, denies/invalid no retry and actor switched, pinned fixture preventing stale rows. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 162: LEG-142 [OPER]: Hızlı giriş performans ve tarayıcı odak ölçümü

[GitHub #162](https://github.com/kemallaydn/fac-pos-mobile/issues/162) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/index.js) · Mevcut kanıt kapısı: `device-acceptance`

- **Amaç, kaynak ve UI akışı:** Scanner latency metrikleri: focus readiness ile decode→authorized GET→identity render sürelerini ayır, `catalogLookupDurationModel` yalnız support. Fiziksel hızlı giriş #151 ile kanıtla.
- **API, veri ve yetki:** No real barcode/person/token in telemetry; synthetic labels; no SLA threshold until baseline measured. No schema change.
- **Uygulama sırası:** [#151](https://github.com/kemallaydn/fac-pos-mobile/issues/151), [#157](https://github.com/kemallaydn/fac-pos-mobile/issues/157) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** p50/p95 (native fixture sample/report), quickly typed start+Enter, blur and repeat, physical device/terminal model, no raw barcode logging. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 163: LEG-144 [OPER]: Cihaz tanılama ve salt okunur destek ekranı

[GitHub #163](https://github.com/kemallaydn/fac-pos-mobile/issues/163) · [Pinli legacy kaynak](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Settings/Tablet/index.js) · Mevcut kanıt kapısı: `device-acceptance`

- **Amaç, kaynak ve UI akışı:** DeviceDiagnosticsPanel destek özetinde OS/version/font/viewport, bağlantı/state salt okunur. Gerçek vendor SDK snapshot yoksa 'doğrulanmadı'; mutate settings yok.
- **API, veri ve yetki:** Tanı verisi redacted (no tokens, endpoint host secrets, customer identifiers), authorized read-only detail, no schema/API additions.
- **Uygulama sırası:** [#3](https://github.com/kemallaydn/fac-pos-mobile/issues/3), [#146](https://github.com/kemallaydn/fac-pos-mobile/issues/146), [#160](https://github.com/kemallaydn/fac-pos-mobile/issues/160) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** Unique info in light/dark/large font, unavailable platform permission, outdated scope and clipboard if approved, supported device test. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.

## Issue 191: POS-UX-008: Market Kasa için responsive üç/iki/tek kolon yerleşim ve güvenli hızlı erişim

[GitHub #191](https://github.com/kemallaydn/fac-pos-mobile/issues/191)

- **Amaç, kaynak ve UI akışı:** `CashierWorkspace` mevcut responsive ekran; gerçek kolon sınırları ve teslim edilen shell'i dokümante et, yeniden geliştirme yerine viewport kalanları test et. Favori/kategori ve ödeme yalnız verified contracts.
- **API, veri ve yetki:** Layout single catalogue/basket instance, terminal guard; API/DB yok. Kasa sayısı ve erişilebilir navigasyon label'ları shared tokens.
- **Uygulama sırası:** [#75](https://github.com/kemallaydn/fac-pos-mobile/issues/75) Mobil önkoşullar plan önerisidir; mevcut issue gate'lerini değiştirmez.
- **Test, hata ve kabul kanıtı:** 360, 480, 768, 1100, 1280 dp with sidebar and zoom; 200% text, TalkBack center/rest, route transfer, UNKNOWN price, disabled actions; physical screenshot proof. Kod varsa tam PR head CI; donanım, sağlayıcı veya canlı kabul ayrı. Eksik kanıtla issue kapanmaz.
