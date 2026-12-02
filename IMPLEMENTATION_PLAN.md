## POS-UX-065 | Read-only device support Share safety

- [x] Captured disabled native Share callback remains inert after the first share sheet resolves.
- [x] `mounted` effect setup/cleanup handles React StrictMode effect replay, while preventing post-unmount callbacks.
- [x] Jest includes fresh enabled share recovery, no unintended sharing, sanitized payload, light/dark StrictMode replay.
- [ ] Exact PR HEAD TypeScript/ESLint/Jest and Source Contracts green then SHA-locked squash merge.
- [ ] Real Android/Share sheet/200% text/TalkBack, physical device and external PSP/TMS/fiscal acceptance; LEG-144 #163 remains OPEN.

## POS-UX-064 | Catalog HTTP duration instrumentation

- [x] Local-only bounded approximate request completion in milliseconds, no PII, barcode, bearer or telemetry, and no automatic lookup.
- [x] Guard display with exact terminal view epoch and barcode, clear on edit/quickscan/reload and older async results.
- [x] Pure finite/invalid clock tests and component light/dark success, network failure and stale session result.
- [ ] Exact PR HEAD TypeScript/ESLint/Jest + Source Contracts SUCCESS then SHA-locked squash merge.
- [ ] Physical Android scanner-focus/input-to-UI timing, real ISP/server latency, TalkBack/200% and staging device acceptance. LEG-142 #162 stays OPEN.

## POS-UX-063 | Settings manual backend ping support code

- [x] Show strict server UUIDv4 from current manual ping HTTP errors only, with original URL+lock scope and A->B->A failure fence.
- [x] Refuse old native callback captured while ping button disabled; no surprise GET after completion.
- [x] Light/dark current error/success and stale/scope-change/disabled React Jest regressions.
- [ ] Exact-head mobile TypeScript/ESLint/Jest + Source Contracts CI then SHA-locked clean squash.
- [ ] Real Android ISP/TLS/captive portal, TalkBack and support logs retention, staging PSP/TMS/fiscal approval. LEG-139 #161, backend #146 remain OPEN.

## POS-UX-062 | Backend HTTP error diagnostic ID in Kasa

- [x] Strict UUIDv4 response X-Request-Id on PosApiFailure only when real server HTTP response available; no token/body or provider IDs, no retry.
- [x] Current-origin fail-only Kasa support code display with A->B->A, background, retry and success cleanup.
- [x] Regression tests on 401/403/500, malformed/unreadable headers, parsed body failures, timeout and false ID suppression.
- [ ] Exact final PR-head TypeScript/ESLint/Jest and Source Contracts CI SUCCESS, then SHA-locked clean squash merge.
- [ ] Real Android/TalkBack / staging support log retention and approved PSP/TMS/fiscal external correlation; #161/#146 stay OPEN.

## POS-UX-061 | Radio semantics and accessible selection

- [x] Use radio `checked` instead of generic `selected` for Kasa/Fiyat Gör server-listed terminals and local basket sort controls.
- [x] Tests for both choices, all light/dark variants, selected transitions and sorting without basket/server mutations.
- [ ] Same PR HEAD mobile JavaScript (TS/ESLint/Jest) and Source Contracts green; conflict-free squash merge.
- [ ] Real Android TalkBack / 200% font, phone/tablet QA and hardware/provider staging evidence. #160 and #177 remain OPEN.

## POS-UX-060 | Hard HTTP timeout without implicit retry

- [x] Race transport and JSON response parsing against one deadline; AbortSignal remains best-effort cancellation.
- [x] Test ignored abort, hung JSON, late success ignored, single attempted logout POST and explicit next ping, 401/403 unchanged.
- [ ] Same-head mobile TypeScript/ESLint/Jest and Source Contracts CI SUCCESS, conflict-free squash merge.
- [ ] Real Android ISP/TLS/captive-portal and production provider/device/staging acceptance. LEG-139 #161 remains OPEN.

## POS-UX-059 | Exact origin-owned connectivity status

- [x] Pair displayed reachability result with unique URL-origin object; render immediately caution checking/unconfigured/paused when origin epoch changes; retain stale response and retry fences.
- [x] Pure origin A->B->A state tests and light/dark component transitions across pending GET.
- [ ] Exact-head TypeScript/ESLint/Jest + Source Contracts CI SUCCESS then squash merge.
- [ ] Physical Android/NetInfo/ISP TLS outage, background/reconnect, accessibility and PSP/fiscal staging. LEG-139 #161 remains OPEN.

## POS-UX-058 | Kasa reachability native retry foreground epoch

- [x] Revoke stale manual ping callbacks across AppState background/inactive -> active and when captured disabled; preserve origin A->B->A guard and GET-only retries.
- [x] Light/dark lifecycle regressions and delayed-GET disabled native callback test.
- [ ] Exact PR-head JavaScript TypeScript/ESLint/Jest and Source Contracts CI then safe squash merge.
- [ ] Real Android network switch, background/resume, scanner/IME, TalkBack/staging and PSP/fiscal acceptance. LEG-139 #161 stays OPEN.

## POS-ARCH-003 M4 | Strict admin-only INTERNAL price DRAFT (2026-12-02)

- [ ] [Mobile #334](https://github.com/kemallaydn/fac-pos-mobile/issues/334): exact safe 64-bit decimal string typed create/find/get/revise client, admin-only form from existing product list, explicit currency/minor scale, confirmed lookup before writes, optimistic version and unknown outcome/callback lock, light/dark tests. [Detailed contract](docs/architecture/POS_ARCH_003_M4_INTERNAL_PRICE_DRAFT_ADMIN_MOBILE.md). Backend [B1.7 #192](https://github.com/kemallaydn/fac-pos-backend/pull/192) full Java25/Postgres CI green/merge and mobile exact-head JS + Source Contracts success required prior to merge.
- [ ] Approved effective price/tax/rounding/currency/unit rules and signed server quote, store inventory ledger, EXTERNAL/HYBRID capability policy, real provider/terminal/staging tests. Do not source an unapproved price DRAFT into Kasa. Parent mobile #327/backend #178 remain OPEN.

## POS-ARCH-003 M3 | Voluntary owner-manager product metadata management (2026-12-02)

- [ ] [Scoped mobile #332](https://github.com/kemallaydn/fac-pos-mobile/issues/332): strict unpriced versioned GET detail/PATCH description/POST disable client, safe current server version, confirmation and no repeat on uncertain outcome, no old session A→B→A, light/dark Jest tests, existing list compatibility. [M3 contract](docs/architecture/POS_ARCH_003_M3_VERSIONED_PRODUCT_ADMIN_MOBILE.md); backend #187 [PR #188](https://github.com/kemallaydn/fac-pos-backend/pull/188) SUCCESS/merged. Exact mobile PR HEAD JS/Jest/TS/ESLint/HTTPS and Source Contracts CI required before merge.
- [ ] Provider approved internal pricebook, stock ledger and unit/tax authority; external PMS/hybrid policy and device/PSP/fiscal acceptance are future epics. Mobile #327 and backend #178 remain OPEN.

## POS-ARCH-003 M2 | OWNER/MANAGER internal products list (2026-12-01)

- [ ] [Scoped #330](https://github.com/kemallaydn/fac-pos-mobile/issues/330): versioned GET internal catalog read-only identity, strict matched tenant/stored aliases with page≤1000/limit≤50, no-store, phone/tablet manager-only manual list and A→B→A guards. Requires same PR-head TS/ESLint/Jest/HTTPS + source contracts SUCCESS and clean expected-head squash. Backend [#184](https://github.com/kemallaydn/fac-pos-backend/pull/184) already merged; internal feature still OFF by default. Parent [#327](https://github.com/kemallaydn/fac-pos-mobile/issues/327) remains OPEN for real units/pricing/stocks and provider/hardware acceptance.

## POS-ARCH-003 M1 | Nonfinancial INTERNAL product identity form (2026-12-01)

- [ ] [Mobile #328](https://github.com/kemallaydn/fac-pos-mobile/issues/328): typed exact 201 POST, strictly scoped owner-manager voluntary product identity admin form, no-store, fail-closed after role/session A→B→A, no hidden retries on unknown outcome. [Doc](docs/architecture/POS_ARCH_003_M1_INTERNAL_PRODUCT_ADMIN_MOBILE.md). Exact PR HEAD JS/TS/ESLint/Jest/source-contract PASS and backend [#181/#182](https://github.com/kemallaydn/fac-pos-backend/pull/182) merge required before source acceptance; mobile epic #327 remains OPEN.

## POS-ARCH-003 | Single Mobile for INTERNAL / EXTERNAL / HYBRID (2026-12-01)

**Accepted direction, not runtime-complete.** Implementation tracked by [mobile open epic #327](https://github.com/kemallaydn/fac-pos-mobile/issues/327) and [backend open epic #178](https://github.com/kemallaydn/fac-pos-backend/issues/178). [Mobile issue #325](https://github.com/kemallaydn/fac-pos-mobile/issues/325), [mobile architecture](docs/architecture/POS_ARCH_003_MULTI_SOURCE_CASHIER_MOBILE.md) and [backend issue #176](https://github.com/kemallaydn/fac-pos-backend/issues/176).

- [ ] M1: one typed FAC POS API and explicit identity-only vs price/unavailable/expired/UNKNOWN/HOLD contracts; compatible current Catalog/Fiyat Gör tests.
- [ ] M2: owner-authorized internal product, barcode, unit, tax/price and stock management UI only after backend B1 APIs and RBAC/migration gates.
- [ ] M3: backend-issued immutable priced quote with source/version/line ordinal/expiry and safe pending/reservation UX only after backend B2 acceptance.
- [ ] M4: privileged read-only source-policy/health settings for INTERNAL/EXTERNAL/HYBRID; no cashier provider switching or secrets in app (requires backend B3).
- [ ] M5: identical Kasa screens for external/hybrid, no silent fallback, safe network errors, approved adapter/crosswalk/quote tests (requires backend B4/B5).
- [ ] M6: actual Android scanner/scale/IME/TalkBack/200%/tablets and verified staging/PSP/TMS/fiscal operator acceptance before enabling payment.

## POS-ARCH-002 | Kasa barkod girişini küçük güvenli bileşene ayır (2026-11-29)

- [ ] [Issue #197](https://github.com/kemallaydn/fac-pos-mobile/issues/197): native `CatalogBarcodeInput` ref/Enter/64-char contract, saf `shouldFocusCatalogBarcode` scope/terminal gate, mevcut `CatalogPanel` GET ve basket mantığı korunacak. Yeni Jest + `CatalogTerminalPicker` regresyonu, exact-head JS/source CI ve doküman/agent checkpoint gerekiyor. [Kaynak detay](docs/architecture/POS_ARCH_002_CATALOG_SCANNER_INPUT.md). Gerçek keyboard-wedge focus, Android tablet/telefon, TalkBack, cihaz sertifikasyonu ve sağlayıcı parasal onayı **AYRI / NOT RUN**.

## POS-UX-008 | Market Kasa responsive layout initial source delivery (2026-11-29)

- [ ] [Issue #191](https://github.com/kemallaydn/fac-pos-mobile/issues/191): compose existing scanner/basket (one state) and safe unpriced Kasa summary for handheld, stacked narrow tablet, two-column mid-tablet and three-column wide tablet; actual category/favorites intentionally unavailable, existing Fiyat Gör read-only route only.
- [Contract and known gaps](docs/design/POS_UX_008_MARKET_CASHIER_LAYOUT.md): exact-head TypeScript/Jest/source CI before squash. On-device 360/768/1280dp screenshots, keyboard scanner focus, TalkBack/200% font/contrast and sticky handheld summary **not yet accepted**. Source-only PR cannot close Kasa epic #164 or any provider-backed LEG issue.

## POS-DS-002 | Shared text input component for safe Connectivity (2026-11-29)

- [ ] [Issue #189](https://github.com/kemallaydn/fac-pos-mobile/issues/189): add controlled accessible 56dp `PosTextField` and consume it in existing `ConnectivityPanel`; preserve HTTPS URL editing contract, lock semantics and manual-only ping. [Source/remaining gates](docs/design/POS_DS_002_TEXT_FIELD.md). Exact-head mobile JS/source CI before merge, physical device screenshot/a11y/keyboard tests separately NOT RUN; no backend/payment/terminal/price change.

## POS-DS-001 | Shared Kasa status/action UI primitives (2026-11-29)

- [ ] [Issue #185](https://github.com/kemallaydn/fac-pos-mobile/issues/185): first safe Design System slice under epic #164: `PosActionButton`, `PosNotice` and real `CashierOverview` migration, disabled payment by construction, existing testIDs and source regressions. [Contract/remaining gates](docs/design/POS_DS_001_SHARED_CASHIER_PRIMITIVES.md). Exact-head required CI before merge; phone/tablet screenshot, TalkBack, contrast and physical scanner/device acceptance separately NOT RUN. This does not complete the whole modern cashier or enable price/payment.

## POS-DS-004 | Fiyat Gör caution notice source adoption (2026-11-29)

- [ ] [Issue #195](https://github.com/kemallaydn/fac-pos-mobile/issues/195): use shared `PosNotice` for exact prior unpriced warning, preserve outer testID, scoped lookup state and disabled money action. [Source/QA](docs/design/POS_DS_004_PRICE_LOOKUP_NOTICE.md), exact-head CI required, phone/tablet screenshot/TalkBack and PMS/PSP pricing acceptance still open.

## POS-INT-008 | Unified future-agent design, code and LEG delivery (2026-11-28)

Before new feature work read [AI_HANDOFF.md](AI_HANDOFF.md), [docs/AI_DELIVERY_WORKFLOW.md](docs/AI_DELIVERY_WORKFLOW.md), [docs/design/RETAIL_POS_DESIGN_SYSTEM_PLAN.md](docs/design/RETAIL_POS_DESIGN_SYSTEM_PLAN.md), [docs/architecture/MOBILE_ARCHITECTURE_EVOLUTION.md](docs/architecture/MOBILE_ARCHITECTURE_EVOLUTION.md), and [docs/legacy-parity/LEGACY_FEATURE_EXECUTION_PLAYBOOK.md](docs/legacy-parity/LEGACY_FEATURE_EXECUTION_PLAYBOOK.md).

Execution has **four complementary tracks**: shared Design System; market-first responsive Kasa with honest empty/error/UNKNOWN/HOLD states; 145-LEG feature-to-UI/backend mapping; separately evidenced staging/device/provider/fiscal acceptance. Perform small issue-linked PRs with exact-head CI and no premature issue closure. This is **documentation-only**: no new dependencies, navigation implementation, payment, price or device activation.

## POS-REF-003 shared asynchronous eligible terminal loader (2026-11-28)

- [ ] [Issue #180](https://github.com/kemallaydn/fac-pos-mobile/issues/180): both Kasa and Fiyat Gör use injected read-only terminal eligibility loader with synchronous double-tap guard, authenticated scope, generation cancellation, stale response fail-closed and explicit error retry. [Tests/contract](docs/POS_REF_003_ELIGIBLE_TERMINAL_USE_CASE.md). Exact-head CI before merge; partial #177 only, no financial activation.

## POS-REF-002 shared pure terminal authorization (2026-11-28)

- [ ] [Issue #178](https://github.com/kemallaydn/fac-pos-mobile/issues/178): move shared authenticated store resolution and exact eligible terminal match out of screens into small pure `features/terminal` model with Node source tests and unchanged Kasa/Fiyat Gör behavior. Exact-head CI required. Broader network cancellation/use-case extraction #177 remains OPEN; no payment or native SDK enablement.

## POS-UX-007: new independent Fiyat Gör identity-only slice (2026-11-28)

- [ ] [Issue #175](https://github.com/kemallaydn/fac-pos-mobile/issues/175): create source-backed modern PriceLookup tab with authorized terminal selection, safe barcode/Enter lookup and read-only result. Fail closed on NOT_FOUND/UNKNOWN/mismatch/scope changes; no price/tax/stock authorization, shopping cart mutation or payment. [Spec](docs/POS_UX_007_PRICE_LOOKUP_IDENTITY.md), exact-head CI and separate on-device acceptance. Broader legacy PriceLookup #174 remains OPEN.

## POS-CAT-003 verified catalog store scope (2026-11-28)

- [ ] [Issue #172](https://github.com/kemallaydn/fac-pos-mobile/issues/172) hardens catalog UI and terminal/lookup eligibility against forged local store IDs/labels and stale baskets; source-backed tests and [spec](docs/POS_CAT_003_VERIFIED_CATALOG_SCOPE.md). Exact-head CI required before merge. Hardware scanner, authenticated staging PMS and price/stock authority remain separate gates.

## POS-UX-003 safe recent cashier lines (2026-11-28)

- [ ] [Issue #170](https://github.com/kemallaydn/fac-pos-mobile/issues/170): scoped four-line recent basket preview in modern phone/tablet overview, no money or payment. Source/Jest regression and exact-head CI required; no device validation or legacy parity acceptance claimed. See `docs/POS_UX_003_RECENT_CASHIER_LINES.md`.

## POS-UX-002 cashier session/store header (2026-11-28)

- [ ] [Issue #168](https://github.com/kemallaydn/fac-pos-mobile/issues/168) source-only safe cashier scope strip: trusted actor/merchant/store/role presentation, no trust inference from local selection labels, device state permanently unverified; exact-head CI required. Legacy parity LEG-028/132, real terminal activation, on-device accessibility and regulated payment acceptance stay separately open.

## In progress: POS-UX-001 cashier workspace (2026-11-28)

- [ ] [Issue #165](https://github.com/kemallaydn/fac-pos-mobile/issues/165) modern safe cassette of basket counts and unavailable amount/payment. Source code and Jest smoke are in the feature PR; exact-head CI, Android screenshot/real devices and deeper legacy feature parity remain independent gates. No financial activation. See `docs/POS_UX_001_SAFE_CASHIER_SUMMARY.md`.

# Implementation plan

## Current code and CI milestones (2026-11-28, verified GitHub snapshot)

- [x] **POS-INT-007 coordination snapshot:** mobile `main` `06f75bf8402000f73fe3b1eb104466a08926967f`, backend `main` `1ccf4cca19dfab5dc43220e330cab721bf971129`, zero open PRs in both repositories before this docs update; exact-main [mobile source 46152065517](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46152065517), [mobile JS/HTTPS 46152065497](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46152065497), [backend verify 46138347504](https://github.com/kemallaydn/fac-pos-backend/actions/runs/46138347504) all SUCCESS. Not a release certificate.
- [x] **POS-INT-005 strict SAMPLE HTTPS:** merged [#63](https://github.com/kemallaydn/fac-pos-mobile/pull/63) to mobile main `06f75bf8`. Real strict TLS/production client, exact ephemeral leaf pin, ten trusted scenarios, one untrusted rejection, 188 Jest tests; [exact-head JS gate 46151888661](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46151888661) SUCCESS. Real staging/backend E2E remains open.
- [x] **POS-MOB-055 fail-closed Android release guard:** merged [#66](https://github.com/kemallaydn/fac-pos-mobile/pull/66) at `8fc47f27`; release variants disabled, debug build remains available. Release and vendor certification **not** complete.
- [x] **POS-MOB-054 read-only day-close review:** merged standalone [#69](https://github.com/kemallaydn/fac-pos-mobile/pull/69) at `44804ba4`. Original stacked #64 closed unmerged.
- [x] **POS-MOB-053 Android SQLite instrumentation source:** merged standalone [#70](https://github.com/kemallaydn/fac-pos-mobile/pull/70) at `216b163f`; exact-head [native Android debug build 46146524167](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46146524167) SUCCESS, and post-merge main native [46148431897](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46148431897) SUCCESS. Emulator process-death workflow has **not** run. Original stacked #65 closed unmerged.

## Still-open integration and release acceptance

- [ ] Real authenticated staging backend/mobile E2E with approved scoped credentials and verified staging CA chain (SAMPLE HTTPS test does not prove this).
- [ ] Opt-in Android emulator process-death instrumentation for native SQLite recovery, then user-verified physical POS/printer/scanner tests.
- [ ] Licensed hardware/provider SDK binding, payment/fiscal acceptance, authorized financial API and recorded evidence; review production gates separately before enabling mutations, HOLD submission or release signing.

## Earlier module plan entries (historical authoring state and independent acceptance to verify)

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

## POS-ARCH-001 | AppShell navigation display extraction (2026-11-29)

- [ ] [Issue #187](https://github.com/kemallaydn/fac-pos-mobile/issues/187) migrates local `menu()` rendering to `PosNavigationMenu` without changing route ids, session guards, financial actions or tablet/phone behavior. New source Jest tests plus unchanged App/Shell regressions. [Design/acceptance spec](docs/architecture/POS_ARCH_001_NAVIGATION_MENU.md). Exact-head CI before merge. Further AppShell refactors, hardware UX and the full Kasa epic remain OPEN.

## POS-DS-003 | Consistent ping state notices (2026-11-29)

- [ ] [Issue #193](https://github.com/kemallaydn/fac-pos-mobile/issues/193): consume `PosNotice` in connectivity result without modifying `GET /api/v1/system/ping`, generation guard, stage text or session URL lock. Required exact-head JS/source CI and visual accessibility/device follow-up; [scope and gaps](docs/design/POS_DS_003_CONNECTIVITY_NOTICES.md). Avoid any false finance/terminal readiness inference.

## POS-DS-005 | Kasa boş sepet erişilebilir ortak bileşen (2026-11-29)

- [ ] [Issue #199](https://github.com/kemallaydn/fac-pos-mobile/issues/199): `PosEmptyState` bileşenini gerçek `CashierOverview` içinde iki durumla tüket; testID/mesajlar, yetkisiz masking ve disabled payment aynı kalmalı. Yeni Jest + mevcut cashier/App regresyonu, exact-head JS/source CI ve [QA notu](docs/design/POS_DS_005_CASHIER_EMPTY_STATE.md). Gerçek telefon/tablet görsel-TalkBack/200% font ve sağlayıcı ödeme onayı ayrı ve açık.

## POS-ARCH-003 | Kasa sepet satırlarını küçük UI bileşenine ayır (2026-11-29)

- [ ] [Issue #201](https://github.com/kemallaydn/fac-pos-mobile/issues/201): `CatalogBasketLine` her ürünü eski native testID, adet +/-/Kaldır ve `QuantityEditor` ile sunar; `CatalogPanel` tek yetkili basket/scoped search/clear/undo koordinatörü olarak kalır. [Doküman](docs/architecture/POS_ARCH_003_CATALOG_BASKET_LINE.md); yeni light/dark/999/adet Jest ve exact-head JS/source contracts CI şart. Native cihaz/büyük sepet/200% font/kontrast kabulü NOT RUN, finansal işlem kapalı.

## POS-REF-001 | Tek ortak terminal seçim listesi (2026-11-29)

- [ ] [Teknik borç #177](https://github.com/kemallaydn/fac-pos-mobile/issues/177): zaten paylaşılan read-only eligibleTerminalUseCase üzerine `EligibleTerminalChoices` UI eklenerek Kasa/Fiyat Gör radio seçimleri ortaklaştırılıyor. [Kaynak/QA](docs/architecture/POS_REF_001_SHARED_TERMINAL_CHOICES.md). Mevcut terminalIsEligible, session/store invalidation ve network/duplicate guards korunmalı; yeni Jest, PriceLookupPanel ve CatalogTerminalPicker regresyonları, exact-head TS/Jest/source CI şart. Ortak React state yönetimi ile gerçek terminal/hardware/UX kabulü ayrı iş ve NOT RUN.

## POS-UX-009 | Handheld Kasa sabit durum dock'u (2026-11-29)

- [ ] [Issue #206](https://github.com/kemallaydn/fac-pos-mobile/issues/206): telefon Kasa `operations` rotasında `ScrollView` dışında / alt nav üstünde, fiyatsız ve ödeme kapalı tek dock; authenticated `scoped` olmayan eski adetler maskelenir, `CashierWorkspace` direct/tablet default `full` korunur; telefon `recent-only` ile son ürünler listesini, eski undo regresyonunu korur. [Ayrıntı / gerçek cihaz kontrolü](docs/design/POS_UX_009_HANDHELD_STICKY_DOCK.md). New Jest + preexisting App/workspace/basket regression; exact-head JS/source CI şart, fiziksel 360–480dp keyboard-wedge, 200% font/TalkBack ve IME örtüşme testleri **NOT RUN**.

## POS-DS-006 | Semantic palette 4.5:1 kontrast kaynak kapısı (2026-11-29)

- [ ] [LEG-137 #160](https://github.com/kemallaydn/fac-pos-mobile/issues/160) için P0 kaynak test dilimi: `PosPaletteContrast.test.ts` ile mevcut 20 light/dark foreground/background pairing AA normal-text eşiğinde otomatik korunur. [Sınır ve ekran/device test gereksinimi](docs/design/POS_DS_006_PALETTE_AA_CONTRAST.md). Exact-head JS/source CI şart, gerçek 200% Android / TalkBack / ekran görüntüsü ve vendor/provider onayı ayrı, ödeme kapalı.

## POS-UX-010 | Telefon Kasa keyboard/IME kaynak güvenliği (2026-11-29)

- [ ] [Issue #209](https://github.com/kemallaydn/fac-pos-mobile/issues/209): `CashierKeyboardAwareDock`, sadece handheld Kasa `route=operations`, native keyboardDidShow/hide olayında dock gizle/göster, unmount'ta listener cleanup; tek güvenilir basket/scoped maskeleme ve disabled ödeme korunsun. [QA açıklaması](docs/design/POS_UX_010_KEYBOARD_AWARE_DOCK.md). Jest event/cleanup + eski App/undo testi, exact-head JS/source CI şart; gerçek cihaz scanner/IME/200% font/TalkBack testleri NOT RUN. #154/#157/#164 tamamlanmadı.

## LEG-144 | Güvenli salt okunur cihaz desteği (2026-11-29)

- [ ] [LEG-144 #163](https://github.com/kemallaydn/fac-pos-mobile/issues/163): legacy Tablet Settings karakterizasyonu: yönetici şifresi ve PAYCORE/PAX/Profilo native menülerini körlemesine çağırma. Yeni `DeviceDiagnosticsPanel` ve saf `deviceDiagnosticsModel` yalnız gerçekten ölçülen public OS/viewport/fontScale gösterir; scanner/printer/scale/terminal bilinçli `doğrulanmadı`. Kaynak testleri + mevcut App regression, exact-head JS/TypeScript/Jest/source contract CI; [gerçek cihaz kabul listesi](docs/design/LEG_144_READONLY_DEVICE_DIAGNOSTICS.md). Matris **P** kaynak temeli; fiziksel Android, erişilebilirlik, yönetici RBAC ve provider/fiscal kapıları **NOT RUN**.


## LEG-139 | Kasa ağ erişimi uyarısı ve GET-only yeniden kontrol (2026-11-29)

- [ ] [LEG-139 #161](https://github.com/kemallaydn/fac-pos-mobile/issues/161): Yalnız `route=operations` içinde `CashierConnectivityBanner`; HTTPS ping 30 sn aralık ve elle kontrol, AppState background/foreground, stale response/host ve unmount koruması, mevcut sepet ve ödeme disabled kalacak. `src/features/connectivity/cashierReachabilityModel.ts` ile read-only status/unknown, [source tasarım ve kabul sınırları](docs/design/LEG_139_CASHIER_CONNECTIVITY_GUARD.md), Jest bileşen/App regresyonu. Legacy NetInfo link statüsüyle backend ping farklıdır, üretici modülü/ödeme retry yok. Exact-head Mobile JS/TypeScript/Jest/ESLint + source contract CI yeşil olmadan merge yok. LEG issue staged Wi-Fi/TLS, Android TalkBack/large text, provider/finansal kabul için açık kalır.


## LEG-136 | Sunucu bağlamına dayalı sade yerel menü (2026-11-29)

- [ ] [LEG-136 #159](https://github.com/kemallaydn/fac-pos-mobile/issues/159) source-only: `posNavigationPolicy` yalnız geçerli oturum ve seçilmiş sunucuya ait mağaza/rol üzerinden Kasa/Fiyat Gör gösterir; AUDITOR/unknown/expired/foreign/missing store için Başlangıç/Ayarlar; signed-out mevcut disabled preview değişmez. Telefon/tablet aynı `PosNavigationMenu` listesi ve `PosAppShell` activeRoute guard'ı; oturum çıkışında/süre dolunca Home. Rol yükseltme veya server izin verilmiyor. [İlgili kaynak ve gerçek cihaz/RBAC kabul koşulları](docs/design/LEG_136_ROLE_SCOPED_NAVIGATION.md). Pure model/Jest RN/App entegrasyonu + önceki Jest regresyonu, current exact-head mobile JS/TS/Jest/ESLint & source contracts CI SUCCESS şart. LEG issue gerçek staging role değişimi, owner security review, 200% font/TalkBack ve provider/finansal kapıları bitmeden açık kalır.


## LEG-137 | Telefon/tablet %200 yazı ölçeği ve başlık semantiği (2026-11-29)

- [ ] [LEG-137 #160](https://github.com/kemallaydn/fac-pos-mobile/issues/160): `PosNavigationMenu` ekran genişliği ve `useWindowDimensions().fontScale` ile Android büyük yazıda telefon 4 tab'ını >=1.6 ölçekte 2x2 sarar, 56dp min dokunma, selected/a11yHint korunur. Tablet yan menüsü logo altında `ScrollView` ile kısa ekranda erişilebilir kalır. Başlangıç/Kasa/Fiyat Gör/Ayarlar ekran başlıkları `accessibilityRole=header`. Koyu/açık palet ve mevcut AA testi korunur; yeni kaynak Jest erişilebilirlik testleri, App regresyonu, [kaynak+cihaz QA planı](docs/design/LEG_137_LARGE_TEXT_NAVIGATION.md). Exact-head JS/TS/Jest/ESLint ve source contracts CI SUCCESS şart. Gerçek Android 200% font, TalkBack, 360–1280dp screenshot, scan/IME ve provider/fiscal acceptance **NOT RUN**, issue OPEN.


## POS-INT-008 | LEG-140 backend evidence synced to canonical matrix (2026-11-29)

- [ ] [Backend LEG-140 #144](https://github.com/kemallaydn/fac-pos-backend/issues/144) kısmi kaynak işi [backend #170](https://github.com/kemallaydn/fac-pos-backend/pull/170) ile `main`'e squash edildi (`7fae1c536e3608c17cad010be017b632b5120d41`), exact-head Java25/PostgreSQL16 [CI 46265087259](https://github.com/kemallaydn/fac-pos-backend/actions/runs/46265087259) 503/503 PASS. Kanıt `docs/legacy-parity/FEATURE_MATRIX.md` LEG-140 **N→P** (yalnız backend default OFF PMS getItem 4 concurrent/32 req-start/s cap), mobile runtime değişmedi. Gerçek ServiceBus/finansal sağlayıcı rate/cancel, dağıtık WAF, stream body iptal, gerçek staging/hardware/security review NOT RUN ve kapanış için açık. Mobile docs-only PR için ayrıca exact-head JS+source CI SUCCESS şart.


## LEG-135 | Fiş sonucu başarı/HOLD/ret salt okunur örnek bileşeni (2026-11-29)

- [ ] [LEG-135 #158](https://github.com/kemallaydn/fac-pos-mobile/issues/158): `src/features/receipt/receiptOutcomeModel.ts` local/unknown/provisional state'lerin tümünü HOLD olarak sınıflandırır, ödeme sonrası TMS/fiscal/fiş hatasını yanlışlıkla ödeme reddi saymaz. Farklı kasiyer/terminal/PSP kanıtı olmadan gerçek başarı yok: `ReceiptOutcomePreview.tsx` yalnız test edilen, canlı Kasa'ya bağlanmamış örnek UI; fiş bastırma, QR, SMS/email, sepet temizleme, ödeme POST ve replay YOK. `__tests__/Leg135ReceiptOutcomePreview.test.tsx` HOLD, explicit ret, tüm aşama onayı, telefon/tablet bağımsız light/dark ve no-action regresyonu; [kaynak/QA belgesi](docs/design/LEG_135_RECEIPT_OUTCOME_PREVIEW.md). Mobile exact PR HEAD JS/TypeScript/Jest/ESLint + Source Contracts CI SUCCESS olmadan merge yok; gerçek provider verified correlation DTO, Android/TalkBack/screenshot, staging/security ve fiscal acceptance NOT RUN, issue açık.


## LEG-134 | Güvenli barkod alanına manuel geri odaklama (2026-11-29)

- [ ] [Mobile LEG-134 #157](https://github.com/kemallaydn/fac-pos-mobile/issues/157): mevcut `CatalogBarcodeInput` forwardRef, Enter/keyboard-wedge ve quickScan yetki politikası korunur. `CatalogPanel` içindeki **Barkod alanına odaklan** butonu yalnız mevcut geçerli oturum + server-returned mağaza + server-eligible UUID terminal ve idle durumunda etkin; tek etkisi aynı TextInput `focus()`. Tekrar scan, network, sepet, fiyat/ödeme/QR/native SDK yok; oturum kapanınca/foreign store/expired scope görünmez. Saf `canRequestCatalogBarcodeFocus`, `Leg134ScannerRefocus.test.tsx` unit+App component/two-theme regresyonu; [kapsam+gerçek cihaz QA](docs/design/LEG_134_SCANNER_REFOCUS.md). Exact HEAD Mobile JS/Jest/TS/ESLint + source contracts CI SUCCESS şart; Android HID wedge, 200% TalkBack, on-screen IME, staging/PSP/TMS/fiscal NOT RUN. LEG matris N→P sadece source, issue açık.


## POS-INT-008 | LEG-141 ilk kasiyer UUID idempotency kaynak kanıtını Mobile matrise taşı (2026-11-29)

- [ ] [Backend LEG-141 #145](https://github.com/kemallaydn/fac-pos-backend/issues/145) partial source [PR #171](https://github.com/kemallaydn/fac-pos-backend/pull/171) ile backend `main` `2fdae10f77fd6eab67859255a729ce3dda98cdb6` birleşti; exact HEAD `7cae2331f9b54a1617f1022c24f24b85c28e83c4`, [Backend Verify #46266193201](https://github.com/kemallaydn/fac-pos-backend/actions/runs/46266193201) Java25/PostgreSQL16 Testcontainers **506/506 PASS**. İşyeri UUID unique ve ilk kasiyer `created_by_user_id` eşleşmesi ile farklı yetkili kasiyerin aynı terminal+belge özetiyle ilk rezervasyonu sahiplenmesi engelleniyor; ilk owner/digest overwrite yok. Mobile kanonik LEG-141 **N→P yalnız backend source**; bu docs PR mobil runtime/Android/API/payment/PSP/fiscal uygulaması DEĞİL. Gerçek Android UUID kalıcılığı, crash/restart, approved takeover, provider idempotency/signed sonuç, staging ve security NOT RUN, backend issue OPEN. Mobile exact-head iki CI kapısı SUCCESS olmadan merge yok.


## LEG-007 | Kasiyer çıkışında boş olmayan yerel kimlik sepeti uyarısı (2026-11-29)

- [ ] [Mobile LEG-007 #76](https://github.com/kemallaydn/fac-pos-mobile/issues/76): pinned `Home/Small/index.js` çıkışta evet/hayır `Alert` gösterir, sadece Login'e geçişi kanıtlar. Yeni `PosSessionPanel` mevcut server logout + local token/scope/basket reset sırasını koruyarak, `PosAppShell` `hasUnpricedBasket` true ise elle çıkıştan önce erişilebilir `Çıkışı iptal et` veya `Sepeti temizleyip çık` uyarısı gösterir. Oturum süresi dolması/foreign scope/https origin değişimi zorunlu local cleanup teyitsiz çalışır. Duplicate logout önlenir, ağda sunucu iptali doğrulanamazsa local token geri yüklenmez. `Leg007SafeManualLogout.test.tsx` no basket/cancel/confirm/double press/remote failure/stale prompt/light-dark ve 56dp. [Kaynak ve device QA](docs/design/LEG_007_LOCAL_BASKET_LOGOUT_GUARD.md). LEG-007 N→P **yalnız local nonfinancial basket UX**, kalıcı UNKNOWN/HOLD/SQLite kayıt kapanışı, actual provider, Android/TalkBack, staging session revocation, security acceptance **NOT RUN**. Mobile exact-head JS/TS/ESLint/Jest + Source Contracts SUCCESS olmadan merge yok, issue OPEN.


## LEG-026 | Terminal yenilemede/degisiminde teyitsiz sepet silinmesini engelle (2026-11-29)

- [ ] [Mobile LEG-026 #90](https://github.com/kemallaydn/fac-pos-mobile/issues/90): frozen `CancelButton.js` `PERMISSION_CANCEL_DOCUMENT`, paymentDone, evet/hayır, finansal işlem log ve olası refund release koşulları OBSERVED, yeni sistemde mali iptal yetkisi ETKİN DEĞİL. Modern `CatalogPanel` zaten `basket-clear` iki aşamalı explicit confirm/fingerprint + cancel içerir; **eksik güvenlik UX**: `loadTerminals()` ve `chooseTerminal()` mevcut ürün kimlikleri varsa örtük `onClear()` yapabiliyor. Kullanıcının kaydedilmemiş kimlik sepeti varken terminal listesini GET veya yeni terminal seçimini açıkça temizlemeden engelle, açıklayıcı uyarı; sıfır satırda mevcut backend yetki kontrolü ve GET korunur. `Leg026GuardedTerminalBasketClear.test.tsx` light/dark, no hidden onClear/network, explicit cancel/confirm, scope fail-closed. [Kaynak ve açık mali kabul](docs/design/LEG_026_LOCAL_BASKET_CLEAR_GUARD.md). LEG-026 N→P **yalnız yerel unpriced basket UI**. Oturum süresi dolma/tenant değişimi güvenlik reseti engellenmez; fiscal/PSP/TMS/void/refund/permission/device/staging/security **NOT RUN**, issue açık. Mobile exact-head JS/TS/Jest/ESLint + Source Contracts CI SUCCESS olmadan merge yok.


## LEG-075 | HopiPay 11/13 çelişkisini testle karantinaya alma (2026-11-29)

- [ ] [Mobile LEG-075 #115](https://github.com/kemallaydn/fac-pos-mobile/issues/115): frozen `Payment/utils.js` `paymentTypes.spentHopiPay.type=13` (l226), `checkInput case 11 -> show(35)` (l798), `addPayment type===13` (l873), `handleHopiPayment type=13` (l1498), ayrı `spentHopi=10` doğrudan gözlemlendi. Bu çelişki **11=13 mapping** ya da canlı sağlayıcı yetkisi olarak çözülmedi. `legacyHopiPayCodeEvidence.ts` salt okunur/bağımsız, type 11 ve 13 için `CONFLICT_BLOCKED` döner, bütün sonuçlar `paymentAllowed:false`; `Leg075HopiPayCodeConflict.test.ts` sayısal değer/invalid string/NaN/10 ayrımını doğrular. [Ayrıntılı tasarım/teyit eksikleri](docs/design/LEG_075_HOPIPAY_CODE_CONFLICT.md). Matrix N→P yalnız kaynak/test karakterizasyonu; staging/Android/hardware, signed provider/PSP/TMS/fiscal/UUID, iade, KVKK, security **NOT RUN**. Hiçbir ödeme API/SDK ekranı aktif edilmedi; #115 OPEN, exact current HEAD iki mobil CI SUCCESS olmadan merge yok.


## POS-INT-009 | Backend LEG-145 golden fixture sonucu Mobile matrise kaynak kanıtı olarak eşitle (2026-11-29)

- [ ] [Backend LEG-145 #147](https://github.com/kemallaydn/fac-pos-backend/issues/147) ve [PR #172](https://github.com/kemallaydn/fac-pos-backend/pull/172): backend `main=868a8783e2ad0567cc2c4219f05eead45bd09efd` MERGED; exact PR HEAD `570950cfa221f9e174ca3b0afdbe78d661bfda96`; [FAC POS Backend Verify #46268472420](https://github.com/kemallaydn/fac-pos-backend/actions/runs/46268472420) Java25/PostgreSQL16 Testcontainers **511/511 PASS**. Frozen `Payment/utils.js` 10 eski UI ödeme kodu ve paraüstü type4, JS float/NaN/0 fallback OBSERVED; `leg-145-payment-types.csv` ile dormant CASH/CARD `LegacyTenderGoldenFixtureTest` exact kuruş, split, max long, fazla/eksik ödeme, para birimi/ölçek ve UNKNOWN no-double-charge davranışı yalnız saf model testidir. Mobile ana LEG-145 N→P yalnız **backend source fixtures**, Mobile LEG-075 P ayrı HopiPay 11/13 ambiguity kabulü değil. [Backend test notu](https://github.com/kemallaydn/fac-pos-backend/blob/868a8783e2ad0567cc2c4219f05eead45bd09efd/docs/LEG_145_TENDER_GOLDEN_FIXTURES.md). Gerçek PSP/TMS/fiscal/devices/Android/security/staging/provider mapping ve paraüstü kuralları NOT RUN, backend #147 açık. Bu Mobile PR docs only; exact current HEAD Mobile JS/TS/ESLint/Jest + Source Contracts SUCCESS olmadan merge yok.


## LEG-010 | Bağımsız Fiyat Gör barkod odağına güvenli elle dönüş (2026-11-29)

- [ ] [Mobile LEG-010 #78](https://github.com/kemallaydn/fac-pos-mobile/issues/78): pinned `PriceLookup/index.js` native scanner type1 vs key buffer 500ms, manual `searchInput.focus()` ve Enter/search davranışı OBSERVED. Modern `PriceLookupPanel` mevcut auth/store/server-eligible terminal ve kimlik-only lookup (fiyat kapalı) üzerinde `price-lookup-barcode-refocus` minimum 56dp accessible butonu ekle; yalnız valid session+verified store+selected server-returned terminal ve idle durumunda etkin, tek etkisi `TextInput.focus()`. `priceLookupModel.focusAuthorizedPriceLookupBarcode` denied/null input için no-op, `Leg010PriceLookupRefocus.test.tsx` light/dark+expiry/foreign/no terminal/in-flight duplicate Enter/no network; mevcut lookup Enter, NOT_FOUND, stale response, fiyat kapalı. [Kaynak/güvenlik kısıtları](docs/design/LEG_010_PRICE_LOOKUP_SCANNER_REFOCUS.md). LEG-010 N→P **yalnız kaynak focus UX**, real HID/Android/500ms debounce/TalkBack/IME/provider signed PMS/PSP/TMS/fiscal/security NOT RUN, issue OPEN. Mobile exact-head JS/TS/ESLint/Jest + Source Contracts CI SUCCESS olmadan merge yok.


## LEG-028 | Telefon/tablet Kasa satış değil geçici liste durum başlığı (2026-11-29)

- [ ] [LEG-028 #92](https://github.com/kemallaydn/fac-pos-mobile/issues/92) frozen `SalesMainHeader.js`: legacy `SATIŞ` başlığı + dolu sepet satır badge; refund back `releaseRefund/clean*` source gözlemi etkin ödeme veya iade yetkisi değil. Modern Kasa `CashierIdentityDraftStatusHeader` tek başlık, `CashierWorkspace` altında mevcut `scoped` ve volatile barcode identity sepet; sunucu taslağı/satışı oluşturulmadı, kaydı bilinmiyor. `OTURUM GEREKLİ` / `BOŞ ÜRÜN LİSTESİ` / `GEÇİCİ ÜRÜN LİSTESİ` + sabit `Satış başlatılmadı · Ödeme kapalı`. `Leg028CashierDraftStatusHeader.test.tsx`: light/dark, scope false eski PII/sayım gösterilmez, nonempty/empty güncellenir, telefon/tablet birer header, mevcut para ve disabled payment duplike edilmez. [Kaynak ve kabul](docs/design/LEG_028_IDENTITY_DRAFT_STATUS_HEADER.md). LEG-028 N→P sadece kaynak UI; backend signed sale ID/payment/VOID/refund/fiscal/Android/staging/security NOT RUN; #92 açık. Merge yalnız PR current HEAD JS/TS/ESLint/Jest+Source Contracts SUCCESS olduğunda.


## POS-UX-011 | Kasa sepet erişilebilirliği

- [ ] #164 / #160: adet=1 silme, ürün bazlı kaldırma, 999 disabled durumu ve yetkili son ürünlerin TalkBack metni. Exact HEAD CI ardından kaynak PR; cihaz TalkBack/200% ekran görüntüsü ve sağlayıcı kabulü ayrı, NOT RUN. Para ve ödeme kapalı.


## POS-UX-012 | Kasa son ürünlerde metin büyütme

- [ ] Refs #160/#164: son ürün adı ve barkodu telefon/tablet görüntüsünde `numberOfLines=2` ile kesilmesin; satır sarma ve full accessible label devam etsin. Jest + exact HEAD JS/source-contract CI, ardından fiziksel Android 200% font ve ekran görüntüsü ayrı kapı. Para/fiş/terminal/PSP açılmaz.


## POS-MOB | Scope transition barcode input hygiene

- [ ] Source: catalog scanner text, basket search and sort reset on auth/store/URL scope change, no new payment/GET. Regression test for logout/relogin light/dark and refocus disabled until server terminal selection. Exact-head CI and separate real Android scanner acceptance required. Refs #157/#78/#164.


## POS-MOB | Rapid scan scope-reset fail-closed

- [ ] Auth/store/baseURL transition quickScan OFF by default (no inherited auto-add), explicit toggle still works after eligible terminal reselected. Add dark/light Jest and exact PR HEAD JS/source-contract CI. Real HID/native scanner device checks NOT RUN. Refs #157, #78 and #164 remain open.


## POS-UX-013 | FOUND identity accessibility

- [ ] Kasa manuel GET sonucunda ürün adı + stok kodu + barkodu bir accessible RN summary olarak okut, fiyat/stok doğrulanmadı bilgisini seslendir; ürünü ekle eylemini ayrı tut. Jest light/dark, scope revoke ve exact-head CI, ardından gerçek Android TalkBack/200% font doğrulaması. Refs #160/#164.


## POS-UX-014 | Adet doğrulama uyarısı erişilebilirliği

- [ ] Kasa QuantityEditor uyarısını ürün adına bağlayan screen-reader label; native error live-region korunsun, 1..999 validasyon ve buton davranışı değişmesin. Light/dark Jest, exact-head CI; fiziksel Android TalkBack ayrı. Refs #160/#201/#164.


## POS-ARCH-004 | Kasa adet eylemleri için stateless sunum sınırı

- [ ] `CatalogBasketLine` +/-/Kaldır eylemlerini yeni `CatalogBasketQuantityActions` bileşenine taşı; testID, erişilebilir etiket, 56dp, 1/999 limitleri ve `onQuantity(barcode,quantity)` sözleşmesi aynı. Light/dark Jest, mevcut basket entegrasyon regresyonu ve iki exact-head CI kontrolü; cihaz testleri ayrı. Refs #201/#164. Finansal durum ekleme.


## POS-UX-015 | Fiyat Gör kimlik özeti

- [ ] Read-only Fiyat Gör FOUND ürününü tam adı/stok kodu/barkodu ile tek accessible View'de duyur; para/stok doğrulanmadı metnini dahil et. Light/dark Jest ve scope revoke regresyonu; exact-head JS/source CI, gerçek Android TalkBack/%200 font ayrı. Refs #160/#164. Para/PSP/fiscal/terminal SDK açma.


## POS-UX-017 | Maksimum adet disabled handler koruması

- [ ] Refs #201/#164: adet 999 iken disable edilmiş `+` eyleminin stale callback çağrısı 1000 dispatch etmesin. 998→999 geçerli, 999→1000 yasak; light/dark direct-handler Jest, mevcut sepet testleri, exact-head JS/source CI. Cihaz kabulü NOT RUN; fiyat/ödeme yok.


## POS-UX-018 | Catalog FOUND sonucu scope sahibi doğrulaması

- [ ] Kasa FOUND preview + taslağa ekleme sadece aynı doğrulanmış session/merchant/store/baseURL/terminal/barcode bağlamında izinli olsun. İki yetkili mağaza arasında in-flight async yanıt ve pure predicate Jest; mevcut tarama/regresyon testleri, exact-head CI zorunlu. Gerçek cihaz/scanner, fiyat/tax/ödeme/PSP/fiscal açılmaz. Refs #164/#157/#160.


## POS-UX-016 | Kasa adet taslağı barkod kapsamı

- [ ] Aynı mounted `QuantityEditor`, barkod değişip adet aynı kaldığında önceki ürünün taslak girişini ve hatasını göstermez; yeni ürün miktarıyla başlar. Light/dark Jest: hata, unsaved draft, identity switch, callback count; exact-head JS/source CI, gerçek Android ekran okuyucu ayrıca. Refs #201/#164/#160; finansal state yok.


## POS-UX-019 | Aynı mağaza seçim nesnesi yeniden oluşturulunca state koruma

- [ ] `CatalogPanel` ve `PriceLookupPanel` scope invalidation effect dependency'sini seçili mağaza nesne referansı yerine merchantId/storeId ile sınırla. Kasa quick-scan focus effect de aynı kimlikleri izlesin. Light/dark Jest: eşdeğer yeni nesneyle terminal/barkod/FOUND korunur; farklı **yetkili** mağaza ID'siyle temizlenir. Exact-head CI ardından cihaz odağı/IME/200% yazı ayrı. Refs #157/#177/#164/#174; finansal authority yok.


## POS-UX-020 | Ağ hatasında yalnız güvenli ürün kimliği sorgusu yeniden deneme

- [ ] Kasa ve Fiyat Gör salt-okunur GET TIMEOUT/NETWORK_UNAVAILABLE hatalarında erişilebilir banner + 56dp manuel yeniden deneme düğmesi; AUTH/FORBIDDEN/UNKNOWN için yeniden deneme yok. Retry scope session/store/terminal/baseURL/barcode ile kilitli ve Kasa hızlı taramada `lookup(false)` (taslağa otomatik ekleme yok). Light/dark, çift tık, başarılı kurtarma ve logout Jest; exact-head JS + source CI. LEG-139 #161 cihaz NetInfo/offline banner ve staging kabulü ayrıca NOT RUN; fiyat/ödeme kapalı.


## POS-UX-021 | Mağaza seçimi için taslak kaybını önleyen onay

- [ ] Aynı yetkili mağaza tekrar seçildiğinde identity basket + undo korunacak. Farklı mağazaya geçişte kaydedilmemiş ürün varsa kullanıcıya sunucu doğrulamalı hedef isimle erişilebilir uyarı, vazgeç/onay eylemi; stale/double onay reddi. Onaylı gerçek değişimde eski volatile basket sıfırlaması, logout ve session expiry temizliği devam eder. Light/dark panel ve shell integration Jest, exact-head JS/source CI. Gerçek Android scanner/TalkBack/%200 font ayrı. Refs #164/#90; fiyat, stok, ödeme/HOLD/PSP/fiscal değişmez.
