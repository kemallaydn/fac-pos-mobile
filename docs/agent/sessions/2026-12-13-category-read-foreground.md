# LEG-017 #81 / POS-ARCH-003 #327 | Foreground category read admission

## STARTED | 2026-12-13 UTC

Connected GitHub editor; no local checkout. Mobile main `082cba4c111d31b63d7efef8bb59d5df4a3681b3` (#430 exact-head JS 2061/2061 and Source Contracts SUCCESS). Backend main `f08e7699` 976/976 SUCCESS; #300 head `292d29b4` Verify 49123152083 running. Existing category proposal product and product category history panels revoke pending state on non-active AppState event, but their current-scope predicates do not check AppState.currentState, permitting reads or filter actions while inactive before the listener fires or after its reset. Align with InternalStockObservationPanel foreground admission. Preserve existing epoch invalidation, explicit manual-only GET, ONAYSIZ evidence, and default-off financial/production gates. Test native foreground/background race and old response rejection in each panel. Full local JS/device/staging NOT RUN; require exact-head JS and Source Contracts before squash.

## PAUSED_CI

Source `c7b9efb0`, `e6f874f0`, regressions `b7dc3943`, `9bf04966` committed. Both read panels require native foreground plus existing exact scope/epoch. Manual GET only, pending response ignored after inactive reset. Local full JS/device/staging NOT RUN. Next: require exact-head JS + Source Contracts SUCCESS and current base before squash. No API, native provider, financial or production changes.

## CI repair checkpoint

Exact head `556d3855`: Source Contracts SUCCESS; JS TypeScript/ESLint SUCCESS, Jest 2040 PASS / 23 FAIL (4 suites), because the React Native Jest AppState fixtures did not establish an active foreground. Set and restore the active-state fixture in both changed panel suites and both existing parent integration suites (`e48ece6e`, `3b7d5050`, `2d5b0853`, `dfd25b78`). Existing assertions and production foreground checks unchanged. Require fresh exact-head JS and Source Contracts checks before merge; local full suite/device/staging NOT RUN.
