# POS-REF-003 | Single read-only terminal eligibility use case

Tracks atomic [issue #180](https://github.com/kemallaydn/fac-pos-mobile/issues/180), scoped inside the larger terminal lifecycle refactor [#177](https://github.com/kemallaydn/fac-pos-mobile/issues/177). Dependency: pure server-context store and exact terminal ID+code guards from POS-REF-002 / merged PR #179.

## Why

Prior Kasa (`CatalogPanel`) and Fiyat Gör (`PriceLookupPanel`) each started `eligibleTerminals` requests using local `loadingTerminals` React state. Rapid double taps before a React render can run the old callback twice, exactly the bug previously discovered for scanner Enter submission. Different screens also carried their own async-eligibility response handling.

## Design

`features/terminal/eligibleTerminalUseCase.ts` exports `createEligibleTerminalLoader()`. Each caller creates **its own** in-memory instance; it accepts a read-only injected port and `isCurrent` scope check.

- Before dispatch, it resolves the selected merchant/store IDs against a **valid authenticated current server context** via `resolveVerifiedTerminalStore` and refuses invalid, foreign, expired and signed-out scopes.
- A synchronous generation and in-flight lock rejects a duplicate request even before the React state changes. A higher generation from `invalidate()` ignores any old response or error, without unlocking a newer request.
- After awaiting the authorized terminal port, it revalidates the caller's current scope and JWT expiry. It returns only server-supplied terminal choices or an explicit `DENIED`/`STALE`/`IGNORED` outcome.
- Both screens keep their own UI presentation and selected-terminal state, while sharing **all request eligibility, duplicate and staleness gates**. On logout/merchant/store/baseUrl change and unmount, the loader is invalidated.
- Node model tests cover authenticated context vs forged labels, denied scope, concurrent double load, invalidation race, stale after expiry or view switch, network errors and retry. Screen Jest tests cover double click and logout while terminal loading.
- Exact-head TS, ESLint, Node/Jest/HTTPS and source contract CI are mandatory before merging.

## Deliberate limits

This does **not** confirm a terminal is physically present, connected or permitted to accept payment. This does not install a vendor driver, call a sale/price/stock provider, display money, authorize discounts/tax, or change fiscal flows. Fully shared React terminal state, device lifecycle, and hardware/staging acceptance remain in #177 and vendor integration issues.
