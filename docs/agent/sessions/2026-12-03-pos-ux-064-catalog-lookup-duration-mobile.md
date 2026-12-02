# POS-UX-064 | Exact-scope read-only catalog lookup duration

Date: 2026-12-03 Europe/Istanbul | State: STARTED
Repo: kemallaydn/fac-pos-mobile
Branch: feat/pos-ux-064-catalog-http-lookup-latency
Baseline main: 41084c4022509d2e315a99ee5bddb043af7c164a
At start: backend main b177407a34a96a1dee88294677714865698de57e; mobile/backend open PR 0. Mobile exact-main CI JS #46980737384 SUCCESS, Source Contracts #46980737421 SUCCESS.
Related [LEG-142 #162](https://github.com/kemallaydn/fac-pos-mobile/issues/162) is PARTIAL. Physical device/legacy scanner acceptance remains OPEN. Pinned legacy `mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/index.js` was inspected and contains screen shell but no real scan timing telemetry; do not invent legacy latency.
Observed new code: `CatalogPanel.lookup` manually sends verified terminal / scoped read-only barcode identity GET with exact request-version and URL/session/store guard but shows no locally measured completion duration. It already keeps financial/price stock/PSP operations disabled.
Goal: display bounded approximate *app-to-backend* lookup duration in ms (not scanner-to-UI or checkout), linked to exact terminal scope/barcode; forget on edit, new request, quick scan, terminal/store/session/origin change, stale late response, unauthorized state. No barcode/token/body in diagnostics or logs; no extra network calls or dependencies.
Tests: pure duration validation, light/dark success/failure and invalidation, pending old-session result. Exact PR head JS/TS/ESLint/Jest and Source Contracts SUCCESS required for SHA-locked squash. Android hardware, keyboard wedge, source/provider/staging and 200% TalkBack NOT RUN. Keep LEG-142 #162 OPEN.

## IN_PROGRESS | code checkpoint

Added `catalogLookupDurationModel.ts` (Performance API clock with safe Date fallback and bounded finite duration), `CatalogPanel.tsx` local timing only for already authorized read-only lookup, duration rendering tied to exact terminal epoch and barcode with lifecycle revocation. Added pure model regressions and light/dark/invalidation/stale-session component tests. Updated plan and status. No local RN run. Exact-head CI NOT YET VERIFIED; feature remains diagnostics only, no money/provider authority.

## IN_PROGRESS | First-head CI failure and repair

Initial PR HEAD `668bda571e21372c9b7d7de7c75cd7b32f7761a9`: Source Contracts #46981591667 SUCCESS, JavaScript #46981591951 FAILED TypeScript TS2304 on direct global `performance` (RN tsconfig lacks DOM declaration); Jest not run for this head. Replaced direct reference with optional structural `globalThis` typed cast while keeping monotonic clock + safe Date fallback. New HEAD must pass **both** exact-head CI checks; no first-head green claim.

## IN_PROGRESS | Second-head Jest expectation repair

PR HEAD `10bf894c83a2897b0b5fe2b0788b0b0c9eee1f99`: TypeScript/ESLint passed; Jest run #46981827846 FAILED 1 of 875 because the new network-failure test assumed terminal setup calls `onClear` exactly once, but current CatalogPanel intentionally calls it for its initial terminal-loader reset and terminal choice. The request does not issue a new clear. Revised test captures pre-lookup onClear count and asserts lookup does not increase it. Source Contracts for this head not treated as next-head pass; both final HEAD workflows required.
