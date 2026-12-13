# POS-ARCH-003 #327 | Exact foreground stock comparison action

## STARTED | 2026-12-13 UTC

Connected GitHub editor; no local checkout. Backend #301 exact head b26ac9df Verify 982/982 PASS merged `4d60ad0f4e30eeeddf7fa4e11d2868a876b2a296`, post-merge CI separate. Mobile main `35b6eb2de14d49f335acb33ef51a7f03875e773f` JS 2069/2069 and Source Contracts SUCCESS. Both PR queues cleared. InternalStockObservationComparisonPanel already revokes on background event, but current() lacks synchronous native foreground check and a used enabled submit can be replayed after settlement. Add foreground admission and consume each accepted comparison action, preserve fresh manual retries and explicit selection changes. Also verify returned signed difference matches the two exact bounded loaded observation quantities as defense in depth; PosApiClient already enforces exact arithmetic. No new API, stock availability, adjustment, sale, money or provider authority. Test inactive pre-listener race, late response, used action, invalid delta; explicit AppState fixture for comparison suite. Full local JS/device/staging NOT RUN; exact-head JS and Source Contracts required.

## PAUSED_CI

Source `d827b271`, five Jest cases `0cef9fcf`, project status updated. Foreground admission, consumed comparison gesture and exact returned delta checks added; existing manual retries and changed selection behavior preserved. Explicit active-state test fixture. Full local JS/device/staging NOT RUN. Next: require exact-head JS + Source Contracts SUCCESS and current base before squash, verify main. No API or financial changes.

## CI repair checkpoint

Exact head `aa72c338`: TypeScript, ESLint and Source Contracts SUCCESS; Jest 2072 PASS / 2 FAIL. Both failures occurred during unmount in tests following the background test, because mockRestore on React Native's existing mocked AppState.addEventListener cleared its subscription implementation. Commit `dcb6b5a4` installs a removable subscription per test, restores mocks at teardown and preserves every production guard and assertion. Full new exact-head JS and Source Contracts required. Backend #301 had exact-head 982/982 PASS before merge, but main `4d60ad0f` run 49139670115 failed with PostgreSQL test connection SQLSTATE 28P01 in InternalPricePolicyEvidenceIntegrationTest (five context errors, zero assertion failures). Same-main failed job rerun requested; no database credentials, flags or production changes. Device/staging NOT RUN.
