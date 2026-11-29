# POS-UX-019 | Stable merchant/store identity across equivalent selector rerenders

State: STARTED, 2026-11-29 UTC. Repo: kemallaydn/fac-pos-mobile; branch: fix/pos-ux-019-semantic-store-selection; mobile main: 6d39ace6e3bdbe8de63dec31180c2142919736a3; backend main: 952ca9c99d7b0dae546d489c5cece2ad83a05ad5. Mobile/backend open PRs 0/0. Mobile main JS #46282953966 completed SUCCESS, source contracts #46282953951 completed SUCCESS.

Existing issue refs: #157 LEG-134 scanner-first focus, #177 shared terminal scope, #164 modern Kasa and #174 Fiyat Gör. Source-only scoped UX, not full acceptance. Frozen legacy not modified.

## Observation

CatalogPanel useEffect scope invalidation depends on selectedStore object reference. PriceLookupPanel similarly resets terminals/barcode and hidden FOUND identity on any new selectedStore object, including one with identical merchant/store IDs. CatalogPanel quick-scan focus effect also depends on selection reference, causing unnecessary refocus. While a new verified scope must reset, unchanged verified IDs under the same session and URL must not lose terminal, text, quick-scan or verified lookup merely because display labels/selection object were re-created.

## Plan

Use primitive selection ID dependencies for scope invalidation in both screens, while retaining session object reference and baseUrl dependency. Catalog quick-scan focus effect must also use primitive selection ID dependencies. Keep all currentScope/ref authorization checks and fail-closed scope predicate from #237 intact. Jest in light/dark for both screens: re-render same IDs with new selection object, verify scanned text, terminal selection, quickScan/filter or read-only FOUND persist; then switch to genuinely different authorized store (same session reference) and verify terminal/result cleared. Existing scanner and stale async tests remain.

## Gates

No backend, native SDK, price, stock, tax, PSP/fiscal, payments or hardware changes. Require both exact-head POS Mobile JS baseline and Source Contracts workflows completed SUCCESS and mergeable PR before squash. Native Android scanner/IME, TalkBack/200% font, provider staging E2E NOT RUN. Update status/plan/design note and session DURING; source-only completion is not device acceptance.

## DURING / source checkpoint
- CatalogPanel scope reset + quick-scan focus now depend on selectedStore merchantId/storeId primitives instead of selectedStore object reference. PriceLookupPanel scope reset same. Session reference and baseURL remain explicit dependencies and trust boundaries. Added two new React TestRenderer tests parameterized for light/dark; Kasa exercises authorized terminal, quickScan, barcode, search/sort state, same IDs re-render (preserve), then different *authorized* store (reset). Fiyat Gör exercises terminal + read-only FOUND, same IDs preserve, other authorized store revoke. Verified display names remain from server context, token never shown, money unavailable. No local Node, Android or hardware test; exact-head CI pending.
