# POS-ARCH-003 #327 | Manual filtered history recovery

## STARTED | 2026-12-14 UTC

GitHub connected editor; no local checkout. Backend #305 merged a10609502065076086a275a6142ed499cc2ae2cd; main Verify 49294558127 SUCCESS. Mobile #438 merged 667f7d3debad0e8f0b5d99938e8008180eba205f; main JS 49294577604 and Source Contracts 49294577715 SUCCESS. Both queues empty. Current panel drops rows and exact filter on all failures. For NETWORK_UNAVAILABLE/TIMEOUT only, retain the previously selected exact server query pair as a scope-bound manual retry intent, never as successful history. Retry from page zero, no automatic request, unfiltered fallback, or old rows; denied/invalid/HTTP errors must not offer filtered retry. Existing foreground/session/gesture protections remain. No API, finance, inventory balance, provider or production changes. Local full JS/device/staging NOT RUN; exact-head CI required.

## PAUSED_CI

Panel implementation 4ade85615bf3f70d5c419d87357e1fc0785846a7; seven Jest cases 6bb1536793b8427f9022288817ec393c20c1a642; status 7edc1b355b55ec64c0f95601916700f603e2f9ad. Manual same-pair retry only for transient transport errors; existing filter marker and read validation unchanged. Clear evidence before recovery; no auto retry, unfiltered fallback or financial authority. Full local JS/device/staging NOT RUN. Next: open PR, require exact-head TypeScript/ESLint/Jest/HTTPS and Source Contracts SUCCESS, check current base, squash by exact head. No deployment.
