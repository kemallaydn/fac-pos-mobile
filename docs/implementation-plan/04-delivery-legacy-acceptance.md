# FAC POS Mobile | Teslim kapıları ve tarihsel kabul planı

[Plan ana dizini](../../IMPLEMENTATION_PLAN.md) · [Canlı issue çalışma standardı](../agent/EXECUTION_QUEUE.md) · [Aktif ve tarihsel karar ayrımı](../architecture/CURRENT_AND_HISTORICAL.md)

Aşağıdaki bölümler eski planın yazıldığı tarihteki kanıt/görev notlarıdır; uygulanmayan hedefler, cihaz/CI ve finansal kabul durumları güncel issue ve kod üzerinden doğrulanır. Bağlantılar yeni dosya konumuna göre korunmuştur.

## Entry 014

### POS-ARCH-003 | External ERP multi-source plan withdrawn (2026-12-05)

The user corrected the wrong conversation context: EXTERNAL ERP/HYBRID source switching, backend B3/B4/B5 integrations and related mobile source-policy UI proposals are **NOT** FAC POS acceptance requirements. This plan is retired, not pending implementation. Continue safe internal product, basket, quote, stock and terminal/payment work under their own approved contracts. Historical epics #327/#178 need separate backlog triage; do not reopen ERP tasks from them.


## Entry 020

### POS-INT-008 | Unified future-agent design, code and LEG delivery (2026-11-28)

Before new feature work read [AI_HANDOFF.md](../../AI_HANDOFF.md), [docs/AI_DELIVERY_WORKFLOW.md](../../docs/AI_DELIVERY_WORKFLOW.md), [docs/design/RETAIL_POS_DESIGN_SYSTEM_PLAN.md](../../docs/design/RETAIL_POS_DESIGN_SYSTEM_PLAN.md), [docs/architecture/MOBILE_ARCHITECTURE_EVOLUTION.md](../../docs/architecture/MOBILE_ARCHITECTURE_EVOLUTION.md), and [docs/legacy-parity/LEGACY_FEATURE_EXECUTION_PLAYBOOK.md](../../docs/legacy-parity/LEGACY_FEATURE_EXECUTION_PLAYBOOK.md).

Execution has **four complementary tracks**: shared Design System; market-first responsive Kasa with honest empty/error/UNKNOWN/HOLD states; 145-LEG feature-to-UI/backend mapping; separately evidenced staging/device/provider/fiscal acceptance. Perform small issue-linked PRs with exact-head CI and no premature issue closure. This is **documentation-only**: no new dependencies, navigation implementation, payment, price or device activation.


## Entry 028

### Implementation plan


## Entry 029

### Current code and CI milestones (2026-11-28, verified GitHub snapshot)

- [x] **POS-INT-007 coordination snapshot:** mobile `main` `06f75bf8402000f73fe3b1eb104466a08926967f`, backend `main` `1ccf4cca19dfab5dc43220e330cab721bf971129`, zero open PRs in both repositories before this docs update; exact-main [mobile source 46152065517](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46152065517), [mobile JS/HTTPS 46152065497](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46152065497), [backend verify 46138347504](https://github.com/kemallaydn/fac-pos-backend/actions/runs/46138347504) all SUCCESS. Not a release certificate.
- [x] **POS-INT-005 strict SAMPLE HTTPS:** merged [#63](https://github.com/kemallaydn/fac-pos-mobile/pull/63) to mobile main `06f75bf8`. Real strict TLS/production client, exact ephemeral leaf pin, ten trusted scenarios, one untrusted rejection, 188 Jest tests; [exact-head JS gate 46151888661](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46151888661) SUCCESS. Real staging/backend E2E remains open.
- [x] **POS-MOB-055 fail-closed Android release guard:** merged [#66](https://github.com/kemallaydn/fac-pos-mobile/pull/66) at `8fc47f27`; release variants disabled, debug build remains available. Release and vendor certification **not** complete.
- [x] **POS-MOB-054 read-only day-close review:** merged standalone [#69](https://github.com/kemallaydn/fac-pos-mobile/pull/69) at `44804ba4`. Original stacked #64 closed unmerged.
- [x] **POS-MOB-053 Android SQLite instrumentation source:** merged standalone [#70](https://github.com/kemallaydn/fac-pos-mobile/pull/70) at `216b163f`; exact-head [native Android debug build 46146524167](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46146524167) SUCCESS, and post-merge main native [46148431897](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46148431897) SUCCESS. Emulator process-death workflow has **not** run. Original stacked #65 closed unmerged.


## Entry 030

### Still-open integration and release acceptance

- [ ] Real authenticated staging backend/mobile E2E with approved scoped credentials and verified staging CA chain (SAMPLE HTTPS test does not prove this).
- [ ] Opt-in Android emulator process-death instrumentation for native SQLite recovery, then user-verified physical POS/printer/scanner tests.
- [ ] Licensed hardware/provider SDK binding, payment/fiscal acceptance, authorized financial API and recorded evidence; review production gates separately before enabling mutations, HOLD submission or release signing.


## Entry 031

### Earlier module plan entries (historical authoring state and independent acceptance to verify)

The unchecked items below are retained as historical per-module work/acceptance notes. An old `CI pending` claim does not override the verified 2026-11-28 main checkpoint above. Likewise a merged source milestone does **not** complete its staging, device, provider or fiscal acceptance.

- [ ] POS-MOB-052: Pure backend-parity cancellation/refund-capacity and receipt/fiscal-item follow-up projections with golden source tests implemented. No live mutation authority, dispatch, VAT allocator, reprint or stock movement. Exact-head CI, authenticated durable admission and real provider/fiscal/device acceptance remain separate.

- [ ] POS-MOB-051: Source-backed TechPos/Profilo/SoftPos/TMS status characterization, safe amount/unknown handling and isolated unavailable device ports implemented with SAMPLE fixtures. Exact-head CI pending; real SDK license/version, native compatibility, authenticated binding and user hardware acceptance remain required. No working vendor payment/printer integration claimed.

- [ ] POS-MOB-050: Native durable GET-only status outbox, immutable intent/reference, atomic lease/CAS/history, bounded retry/manual review and injected scoped worker implemented. Local Jest 22/22, SQLite 8/8, TypeScript/ESLint PASS; exact-head native/CI/staging pending. Unregistered; financial recording/sync receiver contract still OPEN.

- [ ] POS-MOB-049: Sale lifecycle and exact split-tender domain implemented; independent compiled-backend oracle covers all 272 transitions. Local Node/TypeScript/ESLint PASS, exact-head CI pending. Actual financial API/evidence/activation remains a separate prerequisite.

- [ ] POS-MOB-047: Complete persistent HOLD submission UI, full immutable preview recheck, two explicit confirmations, native-before-POST ordering, GET-only restart observation and lifecycle tests. Default-off debug build gate; exact-head CI/native compilation and user device/staging acceptance tracked separately. No financial hold release.

- [x] POS-MOB-048: Debug APK/lint/signature/ABI CI implemented and **verified** on Mac runner, including [post-#70 main Android run 46148431897](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46148431897); final #63 docs/contract-only main SHA has no separate native compile evidence. Emulator/process-kill, vendor SDK, device and release acceptance remain open.

- [ ] POS-MOB-046: Native mutation journal port and coordinator composition, deliberately unregistered; seven Jest and one Python boundary test staged. CI, native build, process-kill and enabled staging required before registration and UI submit.

- [ ] POS-MOB-045: OWNER HOLD evidence selection and read-only verified request preview; six Jest regressions staged. CI/native/staging pending; submission remains disabled.

- [ ] POS-MOB-044: Explicit OWNER read-only native HOLD restart inspection; Jest/Python tests staged. CI/native/staging pending; no submission or observation bridge.

- [ ] POS-MOB-043: Dormant single-attempt submission and GET-only recovery coordinator, canonical native scope adapter, Jest regressions; CI, registered bridge, UI and staging/device verification pending.

- [ ] POS-MOB-042: Dormant typed HOLD submission and native-only persistent request identity journal; CI, authenticated coordinator, bridge, process-kill and staging pending. No UI mutation.

- [ ] POS-MOB-041: Read-only HOLD review history and exact request status client + OWNER panel; Node/Jest regressions staged; CI and staging pending. Backend #87 merged.

- [ ] POS-MOB-040: OWNER read-only reconciliation evidence history and pagination (includes planned evidence-history UI). CI/native/staging pending. Actual decision/approval workflow remains OPEN.

- [ ] POS-MOB-039: Explicit exact sale-to-case handoff using backend #81, strict metadata and scope invalidation, tests staged. Server-authorized case resolution and independent evidence remain open; no release.

- [ ] POS-MOB-038: Native-only durable preparation/readback, dormant application state machine and duplicate-start regression tests. CI/native validation and server-authorized resolution remain OPEN; no runtime mutation bridge or actual checkout.

- [ ] POS-MOB-037: Explicit scoped native journal read and fresh authenticated context/eligible terminal check before backend #80 metadata GET. Jest staged; Android build, staging and physical-device verification open; no sale preparation or provider integration.

- [ ] POS-MOB-036: Non-destructive sale journal V2 origin/actor scope binding, migration and SQL regression tests. Native compilation, scoped adapter and device verification pending.

- [ ] POS-MOB-035: Explicit scoped sale recovery metadata query; backend #80, CI and staging pending. Trusted durable origin/actor binding of future sale journal remains OPEN.

- [ ] POS-MOB-034: Read-only device-wide sale recovery indicator; JS CI, Android bridge and device validation pending.

- [ ] POS-MOB-033: Android decision recovery bridge and screen wiring, pre-POST persistence and foreground restore; JS CI, Android compilation and process-kill instrumentation pending.

- [ ] POS-MOB-032: Durable scoped negative-decision recovery storage; source SQL tests, native compilation and bridge/startup wiring pending.

- [ ] POS-MOB-031: Durable server history discovery and explicit decision verification; backend #79, CI and staging pending.

- [ ] POS-MOB-030: Explicit decision status recovery after uncertain rejection; backend #78, CI and enabled staging pending.

- [ ] POS-MOB-029: Scoped request detail, explicit reject confirmation and uncertain-result handling; backend #77, CI and staging E2E pending.


- [ ] POS-MOB-028: Owner read-only pending refund/cancel review, strict API and expiry display; backend #76, CI and staging pending.


- [ ] POS-MOB-027: Refund-aware report API client and panel; backend #73, CI and staging E2E pending.


- [ ] POS-MOB-026: Scoped daily sales report client/panel, exact decimal money rendering, date selection and invalidation. Backend #66, exact-head CI and enabled staging E2E pending.


- [ ] POS-MOB-025: Read-only store OPEN reconciliation review panel and strict GET contract; backend #54, exact-head CI and staging JWT E2E pending. No mutation or payment.


- [ ] POS-MOB-024: Dormant Android recovery metadata SQLite foundation, durable transition CAS, no destructive recovery; Python SQLite schema tests staged. Native compilation, process death, bridge/startup gate and approved server evidence remain OPEN.


- [ ] POS-MOB-023: Own UNPRICED history older-page navigation and paired cursor contract, strict ordering, Node/Jest tests. Backend PR #50 and exact-head CI pending. No payment or price.


- [ ] POS-MOB-022: Verified bounded (12) multiline barcode batch preflight, separate final confirmation and atomic one-step undo implemented; exact-head Node/TS/Jest/ESLint CI, main merge and physical scanner UX still OPEN. Identity-only, no financial checkout.



- [ ] POS-MOB-021: Own saved UNPRICED draft restore preview, visible item/quantity/identity delta and separately reverified final apply implemented; exact-head Node/TS/ESLint/Jest CI, main merge and physical device UX remain OPEN. No payment/stock/price authority.



- [ ] POS-MOB-020: OWNER-only nonfinancial operational audit panel + strict type-safe cursor transport, Turkish display, tests and docs staged in stacked branch. Needs backend #48/#49, mobile #29, exact-head Mac CI + Android a11y and staging JWT E2E. No money SDK or fiscal route enabled.


- [ ] POS-MOB-019: Read-only owner operator directory, typed cursor API and scoped loading UI in branch. Needs backend POS-BE-021 PR #48, exact-head Node/TS/Jest/ESLint CI, merge and real Android accessibility review. No mutating administration endpoints.


- [ ] POS-MOB-018: Two-confirmation caller-owned UNPRICED draft delete; typed HTTP DELETE + strict version CAS + on-success active-ID invalidation implemented. Needs exact-head TS/Jest/Node CI and POS-BE-020 backend merge; physical device validation remains OPEN.


- [x] POS-MOB-000 Bootstrap project governance, UI/SDK migration docs.
- [ ] POS-MOB-001 Official RN CLI 0.88.1 native skeleton + lockfile generated in PR #5; portable lockfile and source contract tests staged. **Still requires npm ci, TS/Jest and Android smoke build before marking complete.**
- [ ] POS-MOB-002 Real npm/TypeScript/ESLint/Jest CI staged on existing Mac runner; Android emulator/debug baseline and physical device smoke still OPEN.
- [ ] POS-INT-001 Inventory all legacy screens, request/response fixtures, amount units, error states. (Partial API/source inventory exists.)
- [ ] POS-MOB-003 Accessible dark/light shell, responsive phone/tablet navigation and fail-closed unavailable operation cards implemented in branch (source). CI and on-device layout/a11y validation required before final completion.
- [x] POS-MOB-004D: Safe Turkish 429/503 login guidance without account enumeration. Merged PR #13; mobile main source CI #44510412761 and JS/TS/ESLint/Jest CI #44510412837 PASS. Device E2E still OPEN.
- [ ] POS-MOB-004C: Session expiry and foreground revalidation in mobile shell; stale JWT/selection clear with no persistence, no auto-refresh, no financial capability. Source+tests staged; exact-head Mac CI pending.
- [ ] POS-MOB-004 Auth/store/terminal selection: (POS-MOB-004B staging-only email/password, volatile session and read-only store selector implemented; requires backend PR #36 and full device E2E.)  POS-MOB-004A manual ping merged. POS-INT-004 adds read-only authenticated merchant/store context DTO after backend PR #34; actual login/session provisioning, safe mobile store selector UI and hardware terminal authorization remain OPEN.
- [ ] POS-MOB-010: Explicit double-confirm clear + cancel, and safe reject of stale server restore after live basket change. React/Jest regression staged; device confirmation remains.
- [ ] POS-MOB-009: Direct numeric 1-999 quantity editor with explicit apply, external synchronization, and Jest tests. Device keypad remains to validate.
- [ ] POS-MOB-008: Persist/restore server-side UNPRICED identity draft using secure server UUID, exact-scope JWT and expectedVersion CAS; source/Jest tests staged, backend POS-BE-018 pending.
- [ ] POS-MOB-007: Opt-in rapid keyboard barcode Enter -> authorized identity-only local basket, no price/payment; source/Jest tests staged, native device validation open.
- [ ] POS-MOB-005: Barcode text/keyboard-wedge lookup, strict backend identity DTO and editable in-memory quantity-only basket staged with tests. Real PMS/activated terminal, authorized price/stock quote, native scanner and financial checkout remain OPEN. See docs/POS_MOB_005_CATALOG_BASKET.md.
- [ ] POS-MOB-006A Verified terminal picker (existing POS-MOB-005 catalog UI) source/tests staged; terminal SDK attestation/device binding and native tests still open. See docs/POS_MOB_006_TERMINAL_PICKER.md.
- [ ] POS-MOB-006 Implement sale/payment state machine (without real charging until certified).
- [ ] POS-MOB-007 Implement SQLite sale journal + sync outbox with process-kill/restart tests.
- [ ] POS-MOB-008 Implement manufacturer-specific Android POS bridges/adapters, gated on vendor SDK ABI/build tests.
- [ ] POS-MOB-009 Rebuild payment/refund/cancel, receipt and e-archive workflows.
- [ ] POS-MOB-010 Build reports, daily closing and offline UX.
- [ ] POS-INT-003 E2E integration and golden fixtures with backend, regression versus legacy.
- [ ] POS-MOB-011 UX, performance tracing, stability hardening, accessibility and release tests.

Review PR for each task; update PROJECT_STATUS.md with evidence every time. Coordinate API changes via backend contract PR.

- [ ] POS-INT-003 Read-only `/api/v1/system/ping` and `/api/v1/auth/me` TypeScript client source + 11 local unit tests staged. Real backend/mobile E2E, session security and native smoke NOT verified.

- [ ] POS-INT-004 Typed read-only GET /api/v1/auth/context client and fail-closed schema tests implemented in branch; exact-head Mac CI, backend-main CI and integration session tests pending. No payment eligibility inferred.

- [ ] POS-MOB-014: Keyboard-wedge scanner input retained across Enter with store/terminal authorization gating; source and React Jest tests staged, Android hardware verification open.
- [ ] POS-MOB-013: Undo only last local product or quantity edit via scope-resetting pure reducer; source/Jest tests staged; exact-head CI and Android a11y smoke pending. See docs/POS_MOB_013_BASKET_UNDO.md.
- [ ] POS-MOB-015: View-only basket sorting by insertion, Turkish name or quantity; regression tests staged, exact-head CI and device review pending.


## Entry 044

### POS-INT-008 | LEG-140 backend evidence synced to canonical matrix (2026-11-29)

- [ ] [Backend LEG-140 #144](https://github.com/kemallaydn/fac-pos-backend/issues/144) kısmi kaynak işi [backend #170](https://github.com/kemallaydn/fac-pos-backend/pull/170) ile `main`'e squash edildi (`7fae1c536e3608c17cad010be017b632b5120d41`), exact-head Java25/PostgreSQL16 [CI 46265087259](https://github.com/kemallaydn/fac-pos-backend/actions/runs/46265087259) 503/503 PASS. Kanıt `docs/legacy-parity/FEATURE_MATRIX.md` LEG-140 **N→P** (yalnız backend default OFF PMS getItem 4 concurrent/32 req-start/s cap), mobile runtime değişmedi. Gerçek ServiceBus/finansal sağlayıcı rate/cancel, dağıtık WAF, stream body iptal, gerçek staging/hardware/security review NOT RUN ve kapanış için açık. Mobile docs-only PR için ayrıca exact-head JS+source CI SUCCESS şart.



## Entry 047

### POS-INT-008 | LEG-141 ilk kasiyer UUID idempotency kaynak kanıtını Mobile matrise taşı (2026-11-29)

- [ ] [Backend LEG-141 #145](https://github.com/kemallaydn/fac-pos-backend/issues/145) partial source [PR #171](https://github.com/kemallaydn/fac-pos-backend/pull/171) ile backend `main` `2fdae10f77fd6eab67859255a729ce3dda98cdb6` birleşti; exact HEAD `7cae2331f9b54a1617f1022c24f24b85c28e83c4`, [Backend Verify #46266193201](https://github.com/kemallaydn/fac-pos-backend/actions/runs/46266193201) Java25/PostgreSQL16 Testcontainers **506/506 PASS**. İşyeri UUID unique ve ilk kasiyer `created_by_user_id` eşleşmesi ile farklı yetkili kasiyerin aynı terminal+belge özetiyle ilk rezervasyonu sahiplenmesi engelleniyor; ilk owner/digest overwrite yok. Mobile kanonik LEG-141 **N→P yalnız backend source**; bu docs PR mobil runtime/Android/API/payment/PSP/fiscal uygulaması DEĞİL. Gerçek Android UUID kalıcılığı, crash/restart, approved takeover, provider idempotency/signed sonuç, staging ve security NOT RUN, backend issue OPEN. Mobile exact-head iki CI kapısı SUCCESS olmadan merge yok.



## Entry 050

### LEG-075 | HopiPay 11/13 çelişkisini testle karantinaya alma (2026-11-29)

- [ ] [Mobile LEG-075 #115](https://github.com/kemallaydn/fac-pos-mobile/issues/115): frozen `Payment/utils.js` `paymentTypes.spentHopiPay.type=13` (l226), `checkInput case 11 -> show(35)` (l798), `addPayment type===13` (l873), `handleHopiPayment type=13` (l1498), ayrı `spentHopi=10` doğrudan gözlemlendi. Bu çelişki **11=13 mapping** ya da canlı sağlayıcı yetkisi olarak çözülmedi. `legacyHopiPayCodeEvidence.ts` salt okunur/bağımsız, type 11 ve 13 için `CONFLICT_BLOCKED` döner, bütün sonuçlar `paymentAllowed:false`; `Leg075HopiPayCodeConflict.test.ts` sayısal değer/invalid string/NaN/10 ayrımını doğrular. [Ayrıntılı tasarım/teyit eksikleri](../../docs/design/LEG_075_HOPIPAY_CODE_CONFLICT.md). Matrix N→P yalnız kaynak/test karakterizasyonu; staging/Android/hardware, signed provider/PSP/TMS/fiscal/UUID, iade, KVKK, security **NOT RUN**. Hiçbir ödeme API/SDK ekranı aktif edilmedi; #115 OPEN, exact current HEAD iki mobil CI SUCCESS olmadan merge yok.



## Entry 051

### POS-INT-009 | Backend LEG-145 golden fixture sonucu Mobile matrise kaynak kanıtı olarak eşitle (2026-11-29)

- [ ] [Backend LEG-145 #147](https://github.com/kemallaydn/fac-pos-backend/issues/147) ve [PR #172](https://github.com/kemallaydn/fac-pos-backend/pull/172): backend `main=868a8783e2ad0567cc2c4219f05eead45bd09efd` MERGED; exact PR HEAD `570950cfa221f9e174ca3b0afdbe78d661bfda96`; [FAC POS Backend Verify #46268472420](https://github.com/kemallaydn/fac-pos-backend/actions/runs/46268472420) Java25/PostgreSQL16 Testcontainers **511/511 PASS**. Frozen `Payment/utils.js` 10 eski UI ödeme kodu ve paraüstü type4, JS float/NaN/0 fallback OBSERVED; `leg-145-payment-types.csv` ile dormant CASH/CARD `LegacyTenderGoldenFixtureTest` exact kuruş, split, max long, fazla/eksik ödeme, para birimi/ölçek ve UNKNOWN no-double-charge davranışı yalnız saf model testidir. Mobile ana LEG-145 N→P yalnız **backend source fixtures**, Mobile LEG-075 P ayrı HopiPay 11/13 ambiguity kabulü değil. [Backend test notu](https://github.com/kemallaydn/fac-pos-backend/blob/868a8783e2ad0567cc2c4219f05eead45bd09efd/docs/LEG_145_TENDER_GOLDEN_FIXTURES.md). Gerçek PSP/TMS/fiscal/devices/Android/security/staging/provider mapping ve paraüstü kuralları NOT RUN, backend #147 açık. Bu Mobile PR docs only; exact current HEAD Mobile JS/TS/ESLint/Jest + Source Contracts SUCCESS olmadan merge yok.
