# FAC POS Mobile | POS-ARCH-003 M1.22 INTERNAL lookup read-only source contract

State: STARTED; UTC date 2026-12-07.
Actor: ChatGPT connected GitHub; no local checkout.
Mobile repository: kemallaydn/fac-pos-mobile; branch: test/pos-arch-003-m122-internal-barcode-source-contract; baseline main: 284eca6580cf6196d16ae70a434680c69fc744de.
Backend repository: kemallaydn/fac-pos-backend; baseline main: ad5b3ab191b6454c8f55bb7c972faa0af84437e7 (backend #246 PostgreSQL proof merged).
Issue: mobile #327, backend #178. At start mobile open PR count: 0.
Post-merge main JS + Source Contracts checks from #354 were SUCCESS; backend main push #47833460147 IN_PROGRESS at start.

Goal: bind previously merged opt-in `lookupInternalCatalog` to independent Node24 source-contract test in `tests/*.test.mjs` (executed by both mobile JS and Source Contracts workflows), and add exact backend contract description to API_CONTRACTS.md. Test only the actual client transport + strict responses. No Kasa/PriceLookup UI activation or fallbacks.
Must prove exact GET endpoint, query/bearer/no-store, original barcode leading zeros, FOUND/NOT_FOUND, forged money/stock/tax, foreign/malformed input, UNKNOWN, denied/not-enabled/network no retry.
No backend changes; no claimed live HTTP/staging/provider/device execution; default OFF; never expose financial capabilities.
Local Node/Jest/TS/ESLint NOT RUN; two exact mobile PR HEAD workflow SUCCESS required before squash merge. Android/physical terminal/operator/staging NOT RUN.
NEXT: add tests and docs; PR; inspect full CI; only SHA-locked merge when green.

## CHECKPOINT | IN_PROGRESS | 2026-12-07

- Added `tests/pos-internal-catalog-contract.test.mjs` six Node24 tests for exact HTTP client use and strict negative/fail-closed protections. The current CI workflows invoke `node --experimental-strip-types --test tests/*.test.mjs`; no workflow change necessary.
- Updated `API_CONTRACTS.md` with backend canonical default-OFF OpenAPI route at `ad5b3ab191b6454c8f55bb7c972faa0af84437e7`, explicitly source-level synthetic contract, NOT live staging/hardware.
- Updated `PROJECT_STATUS.md`. Local Node/TypeScript/ESLint/Jest NOT RUN.
- NEXT: open PR, inspect full current HEAD CI (mobile JavaScript and Source Contracts), fix failures before merge.
