# POS-UX-029 | Reject stale read-only ping callbacks

START 2026-11-30T10:29:41.380Z; mobile main `882d2bd58aacfc5cf33c076455edf535989ccdfd`, backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`; issue #255; branch `fix/pos-ux-029-stale-ping-origin`; #254 merged and post-merge checks pending at start.

Source: stale `CashierConnectivityBanner` retry onPress retains old `check` closure for old baseURL. Restrict new ping requests and displayed async completion to the latest rendered origin without altering bounded poll, foreground/background or read-only classification. Existing ping never implies terminal/payment readiness. Jest light/dark stale origin callback and valid new retry. No local Node/Jest run, require both CI jobs on exact PR HEAD. Physical Android/scanner/TalkBack/200% font/staging/provider NOT RUN.

## DURING 2026-11-30T10:30:10.950Z
- Source `f78d002305705a76e9d7e152b5b37e0624d7a1dc`: latest rendered baseUrl ref gates new requests and completion for anonymous ping, no mutation or financial API touched.
- Test `f50a74b4d215ea2e0286122ebe9c798f5faca84c`: stale retry after origin switch in both color schemes, latest new-host retry and cleared URL.
- PROJECT_STATUS `ec2ccf6e59114915b18c454565ee11b7f54ee9f8`. No local Node tests or physical device acceptance. Exact PR HEAD CI required.
