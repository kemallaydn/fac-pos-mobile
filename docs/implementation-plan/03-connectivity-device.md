# FAC POS Mobile | Bağlantı, teşhis ve güvenli retry

[Plan ana dizini](../../IMPLEMENTATION_PLAN.md) · [Canlı issue çalışma standardı](../agent/EXECUTION_QUEUE.md) · [Aktif ve tarihsel karar ayrımı](../architecture/CURRENT_AND_HISTORICAL.md)

Aşağıdaki bölümler eski planın yazıldığı tarihteki kanıt/görev notlarıdır; uygulanmayan hedefler, cihaz/CI ve finansal kabul durumları güncel issue ve kod üzerinden doğrulanır. Bağlantılar yeni dosya konumuna göre korunmuştur.

## Entry 002

### POS-UX-065 | Read-only device support Share safety

- [x] Captured disabled native Share callback remains inert after the first share sheet resolves.
- [x] `mounted` effect setup/cleanup handles React StrictMode effect replay, while preventing post-unmount callbacks.
- [x] Jest includes fresh enabled share recovery, no unintended sharing, sanitized payload, light/dark StrictMode replay.
- [ ] Exact PR HEAD TypeScript/ESLint/Jest and Source Contracts green then SHA-locked squash merge.
- [ ] Real Android/Share sheet/200% text/TalkBack, physical device and external PSP/TMS/fiscal acceptance; LEG-144 #163 remains OPEN.


## Entry 003

### POS-UX-064 | Catalog HTTP duration instrumentation

- [x] Local-only bounded approximate request completion in milliseconds, no PII, barcode, bearer or telemetry, and no automatic lookup.
- [x] Guard display with exact terminal view epoch and barcode, clear on edit/quickscan/reload and older async results.
- [x] Pure finite/invalid clock tests and component light/dark success, network failure and stale session result.
- [ ] Exact PR HEAD TypeScript/ESLint/Jest + Source Contracts SUCCESS then SHA-locked squash merge.
- [ ] Physical Android scanner-focus/input-to-UI timing, real ISP/server latency, TalkBack/200% and staging device acceptance. LEG-142 #162 stays OPEN.


## Entry 004

### POS-UX-063 | Settings manual backend ping support code

- [x] Show strict server UUIDv4 from current manual ping HTTP errors only, with original URL+lock scope and A->B->A failure fence.
- [x] Refuse old native callback captured while ping button disabled; no surprise GET after completion.
- [x] Light/dark current error/success and stale/scope-change/disabled React Jest regressions.
- [ ] Exact-head mobile TypeScript/ESLint/Jest + Source Contracts CI then SHA-locked clean squash.
- [ ] Real Android ISP/TLS/captive portal, TalkBack and support logs retention, staging PSP/TMS/fiscal approval. LEG-139 #161, backend #146 remain OPEN.


## Entry 005

### POS-UX-062 | Backend HTTP error diagnostic ID in Kasa

- [x] Strict UUIDv4 response X-Request-Id on PosApiFailure only when real server HTTP response available; no token/body or provider IDs, no retry.
- [x] Current-origin fail-only Kasa support code display with A->B->A, background, retry and success cleanup.
- [x] Regression tests on 401/403/500, malformed/unreadable headers, parsed body failures, timeout and false ID suppression.
- [ ] Exact final PR-head TypeScript/ESLint/Jest and Source Contracts CI SUCCESS, then SHA-locked clean squash merge.
- [ ] Real Android/TalkBack / staging support log retention and approved PSP/TMS/fiscal external correlation; #161/#146 stay OPEN.


## Entry 007

### POS-UX-060 | Hard HTTP timeout without implicit retry

- [x] Race transport and JSON response parsing against one deadline; AbortSignal remains best-effort cancellation.
- [x] Test ignored abort, hung JSON, late success ignored, single attempted logout POST and explicit next ping, 401/403 unchanged.
- [ ] Same-head mobile TypeScript/ESLint/Jest and Source Contracts CI SUCCESS, conflict-free squash merge.
- [ ] Real Android ISP/TLS/captive-portal and production provider/device/staging acceptance. LEG-139 #161 remains OPEN.


## Entry 008

### POS-UX-059 | Exact origin-owned connectivity status

- [x] Pair displayed reachability result with unique URL-origin object; render immediately caution checking/unconfigured/paused when origin epoch changes; retain stale response and retry fences.
- [x] Pure origin A->B->A state tests and light/dark component transitions across pending GET.
- [ ] Exact-head TypeScript/ESLint/Jest + Source Contracts CI SUCCESS then squash merge.
- [ ] Physical Android/NetInfo/ISP TLS outage, background/reconnect, accessibility and PSP/fiscal staging. LEG-139 #161 remains OPEN.


## Entry 009

### POS-UX-058 | Kasa reachability native retry foreground epoch

- [x] Revoke stale manual ping callbacks across AppState background/inactive -> active and when captured disabled; preserve origin A->B->A guard and GET-only retries.
- [x] Light/dark lifecycle regressions and delayed-GET disabled native callback test.
- [ ] Exact PR-head JavaScript TypeScript/ESLint/Jest and Source Contracts CI then safe squash merge.
- [ ] Real Android network switch, background/resume, scanner/IME, TalkBack/staging and PSP/fiscal acceptance. LEG-139 #161 stays OPEN.


## Entry 017

### POS-DS-002 | Shared text input component for safe Connectivity (2026-11-29)

- [ ] [Issue #189](https://github.com/kemallaydn/fac-pos-mobile/issues/189): add controlled accessible 56dp `PosTextField` and consume it in existing `ConnectivityPanel`; preserve HTTPS URL editing contract, lock semantics and manual-only ping. [Source/remaining gates](../../docs/design/POS_DS_002_TEXT_FIELD.md). Exact-head mobile JS/source CI before merge, physical device screenshot/a11y/keyboard tests separately NOT RUN; no backend/payment/terminal/price change.


## Entry 040

### LEG-144 | Güvenli salt okunur cihaz desteği (2026-11-29)

- [ ] [LEG-144 #163](https://github.com/kemallaydn/fac-pos-mobile/issues/163): legacy Tablet Settings karakterizasyonu: yönetici şifresi ve PAYCORE/PAX/Profilo native menülerini körlemesine çağırma. Yeni `DeviceDiagnosticsPanel` ve saf `deviceDiagnosticsModel` yalnız gerçekten ölçülen public OS/viewport/fontScale gösterir; scanner/printer/scale/terminal bilinçli `doğrulanmadı`. Kaynak testleri + mevcut App regression, exact-head JS/TypeScript/Jest/source contract CI; [gerçek cihaz kabul listesi](../../docs/design/LEG_144_READONLY_DEVICE_DIAGNOSTICS.md). Matris **P** kaynak temeli; fiziksel Android, erişilebilirlik, yönetici RBAC ve provider/fiscal kapıları **NOT RUN**.



## Entry 041

### LEG-139 | Kasa ağ erişimi uyarısı ve GET-only yeniden kontrol (2026-11-29)

- [ ] [LEG-139 #161](https://github.com/kemallaydn/fac-pos-mobile/issues/161): Yalnız `route=operations` içinde `CashierConnectivityBanner`; HTTPS ping 30 sn aralık ve elle kontrol, AppState background/foreground, stale response/host ve unmount koruması, mevcut sepet ve ödeme disabled kalacak. `src/features/connectivity/cashierReachabilityModel.ts` ile read-only status/unknown, [source tasarım ve kabul sınırları](../../docs/design/LEG_139_CASHIER_CONNECTIVITY_GUARD.md), Jest bileşen/App regresyonu. Legacy NetInfo link statüsüyle backend ping farklıdır, üretici modülü/ödeme retry yok. Exact-head Mobile JS/TypeScript/Jest/ESLint + source contract CI yeşil olmadan merge yok. LEG issue staged Wi-Fi/TLS, Android TalkBack/large text, provider/finansal kabul için açık kalır.



## Entry 066

### POS-UX-020 | Ağ hatasında yalnız güvenli ürün kimliği sorgusu yeniden deneme

- [ ] Kasa ve Fiyat Gör salt-okunur GET TIMEOUT/NETWORK_UNAVAILABLE hatalarında erişilebilir banner + 56dp manuel yeniden deneme düğmesi; AUTH/FORBIDDEN/UNKNOWN için yeniden deneme yok. Retry scope session/store/terminal/baseURL/barcode ile kilitli ve Kasa hızlı taramada `lookup(false)` (taslağa otomatik ekleme yok). Light/dark, çift tık, başarılı kurtarma ve logout Jest; exact-head JS + source CI. LEG-139 #161 cihaz NetInfo/offline banner ve staging kabulü ayrıca NOT RUN; fiyat/ödeme kapalı.
