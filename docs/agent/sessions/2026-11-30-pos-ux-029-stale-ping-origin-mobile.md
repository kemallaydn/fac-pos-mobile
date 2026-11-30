# POS-UX-029 | Reject stale read-only ping callbacks

START 2026-11-30T10:29:41.380Z; mobile main `882d2bd58aacfc5cf33c076455edf535989ccdfd`, backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`; issue #255; branch `fix/pos-ux-029-stale-ping-origin`; #254 merged and post-merge checks pending at start.

Source: stale `CashierConnectivityBanner` retry onPress retains old `check` closure for old baseURL. Restrict new ping requests and displayed async completion to the latest rendered origin without altering bounded poll, foreground/background or read-only classification. Existing ping never implies terminal/payment readiness. Jest light/dark stale origin callback and valid new retry. No local Node/Jest run, require both CI jobs on exact PR HEAD. Physical Android/scanner/TalkBack/200% font/staging/provider NOT RUN.
