# FAC POS Mobile session | M1.21 INTERNAL barcode lookup client

UTC date: 2026-12-07. State: STARTED. GitHub connected agent; no local checkout.
Mobile main at start: 1271d25baf898dc4ab1c1645feef1867a585b6a0
Backend main: 37a750926800f60feb097ab91675d6b9ac9d66db
Branch: feat/pos-arch-003-m121-internal-barcode-client-20261207
Tracking: mobile epic #327, backend epic #178. Backend dependency PR #245, exact CI pending.
Open PRs before work: mobile zero; backend #245 implementing separately default-OFF attested-terminal GET.
Goal: Typed, strict read-only client for INTERNAL exact barcode identity with current bearer+merchant/store/terminal; no automatic PMS fallback, no money/stock/tax approval. API available as opt-in method only, not connected to live Kasa.
Mobile main postmerge JavaScript and Source Contracts CI SUCCESS at start. Local TypeScript/ESLint/Jest/Android NOT RUN; require both exact PR HEAD workflows SUCCESS before merge. Backend #245 must merge first.
NEXT: strict client, negative tests, source status/contract, PR and CI.
