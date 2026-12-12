# LEG-139 #161 | Consume manual reachability retry actions

## STARTED | 2026-12-12 UTC

Connected GitHub editor, no local checkout. Mobile main `8d5dd715b80961436bc105335b11e04f821f1109`; #418 exact-head JS 48989609075 failed PriceLookupPanel timeout/missing input (2016/2018), same-head failed-job retry queued, source SUCCESS. Mobile main JS 48989610531 in progress. Backend main `31e9c9630be92bb05bdbc30cab788398077216e6` Verify in progress; #295 `b7a35e3be95bca878d78d1fe12aff532b768c3a6` Verify 48989908665 queued. Frozen Home/Small/index.js lines 45,83,86–88,243–244 observe NetInfo link state, not backend/financial status. Current cashier ping already protects origin, foreground and pending request, but a used enabled handler can trigger another GET after settlement or after a newer scheduled ping. Bind manual handler to existing request generation; retain 30-second poll, foreground and GET-only semantics. Add light/dark success/failure and interval stale-action tests. No provider/payment/native/dependency/flag changes. Full local/device/staging NOT RUN; require exact-head JS and Source Contracts before squash.

## PAUSED_CI

Source 61565a99; six light/dark Jest regressions 83285b4a; status 1f39056c committed. Reuses the monotonic request generation to reject already-consumed or replaced enabled native retry handlers while preserving intentional fresh GET, scheduled 30s probe and background/origin/disabled fences. Full local JS/Android/device/staging NOT RUN. Next: open PR, verify exact-head JS and Source Contracts SUCCESS, squash if green, then verify main. No price, stock, payments, provider, dependencies or flags changed.
