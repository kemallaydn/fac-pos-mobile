# POS-UX-066 | Fiyat Gör HTTP duration

START 2026-12-03 UTC, GitHub connector, mobile main `56dab111ea8541857cd502f359da7ee91f61432a`, backend main `b177407a34a96a1dee88294677714865698de57e`.

Branch `feat/pos-ux-066-price-lookup-http-duration`. Related partial issues #162 (LEG-142), #174 (Fiyat Gör). Reuse bounded local HTTP duration from Kasa. Only current session, store, terminal and barcode may show result. No new API, telemetry, price, stock, payment, fiscal or device capability. Local tests NOT RUN. Require exact-head JS and Source Contracts SUCCESS before merge. Real Android/HID/TalkBack/staging/provider acceptance NOT RUN.

Checkpoint: STARTED. Next implement safe duration, Jest tests, PR, CI and exact-head verification.
