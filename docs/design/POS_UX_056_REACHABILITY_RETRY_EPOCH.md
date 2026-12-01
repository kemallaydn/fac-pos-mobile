# POS-UX-056 | Kasa reachability retry origin epochs

## Existing safe behavior

- `CashierConnectivityBanner` performs only anonymous `GET /api/v1/system/ping` while Kasa is mounted and active. Polling and an explicit retry never authorize terminal pairing, product pricing, sale, payment, refund or fiscal recording.
- It revokes pending responses on background/unmount, and a changing URL causes a new effect and first GET. However, comparing only URL text allows an older native retry from first origin A to be mistakenly current again after A->B->A once the final A GET completes.

## Source-only fix

- A unique render-time `{baseUrl}` object identity is replaced whenever the current base URL changes. Each memoized `check` callback captures that scope. A native handler must match the **same object** at event time before any new ping, not merely an identical URL string.
- Existing in-flight duplicate gate, timeout/error classification, quiet background intervals, active foreground resume and 6s timeout are unchanged. No new dependency or release flag.
- Light/dark React test validates A->B->A first automatic pings, denies the first A retry callback and permits only the current A retry. Tests assert no payment/sale success claim. Jest/TS/ESLint/HTTPS and source contracts exact PR HEAD green required before squash.

## Limitations

- Source-only anonymous reachability, not backend readiness, user session validity, physical device availability, actual scanner/terminal acceptance, or successful sale/payment. LEG-139 #161 remains OPEN until authorized staging/network/real device evidence.
- Android/TalkBack/200%-font, hardware scanner, provider staging, payment/fiscal acceptance NOT RUN; backend unchanged.
