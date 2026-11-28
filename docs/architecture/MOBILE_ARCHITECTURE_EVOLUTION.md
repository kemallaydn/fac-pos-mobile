# FAC POS Mobile | Incremental feature-first architecture evolution

Status: **approved engineering direction / migration plan**, not an assertion that all target folders or libraries already exist. Follow [mobile ARCHITECTURE.md](../../ARCHITECTURE.md), [AGENTS.md](../../AGENTS.md) and [execution workflow](../AI_DELIVERY_WORKFLOW.md).

## Current source snapshot to preserve (verify before editing)

- React Native **community CLI** 0.88.1, React 19.3.0, TypeScript, Android-first, Jest and ESLint in `package.json` at the 2026-11-28 review.
- `src/app/PosAppShell.tsx` contains local navigation, UI styling, session/store management and identity-only basket coordination. It is a safe preview, not an operational payment checkout.
- `src/app/navigation/posNavigation.ts` uses a local route union; a full navigation package is not yet installed.
- `src/design-system/posTheme.ts` provides semantic light/dark palettes, spacing, tablet breakpoint **768dp**, 56dp minimum touch target.
- `src/infrastructure/http/PosApiClient.ts` currently combines numerous typed endpoints, transport and decoders. Existing tests and consumers must survive modularization.
- `src/features/catalog/catalogDraftModel.ts` models a volatile **unpriced** identity-only basket; **not** payment state or a durable sale journal.
- `src/features/terminal/eligibleTerminalUseCase.ts` is an injected, read-only asynchronous authorization boundary with generation/staleness checks; preserve auth and cancellation semantics.
- `src/features/recovery/*` and `src/infrastructure/sqlite/*` contain parts of durable local recovery preparation; that does **not** mean financial start/reconciliation is enabled or device tested.

## Target design (create only files actually needed)

~~~text
src/
  app/
    bootstrap/                  # composition/root providers
    navigation/                 # strongly typed route/admission rules
    shell/                      # handheld/tablet layout and scope header
  design-system/
    tokens/                     # palette/type/spacing/status/breakpoints
    components/                 # accessible shared primitives
    layouts/                    # cashier retail profiles, no financial rules
  features/
    session/
      domain/  application/  ui/  __tests__/
    catalog/
    basket/
    price-lookup/
    terminal/
    checkout/                   # dormant until trusted quote exists
    payment/                    # dormant financial command UI
    recovery/
    refund/
    customer/
    campaigns/
    reports/
    settings/
  infrastructure/
    http/                       # per-domain client transport + decoding
    sqlite/                     # atomic native journal adapters
    storage/  logging/
  integrations/
    devices/
      scanner/  scale/  printer/  terminal/
      vendors/                  # scoped approved native SDK adapters
    legacy/                     # observed -> typed boundary only
  shared/
    errors/  utils/  types/     # ONLY truly cross-feature primitives
~~~

This is a **logical destination**, not a request to mass-create empty directories. A feature with one small pure helper does not need four boilerplate layers. Maintain the currently established import paths via compatibility façade while refactoring.

## Direction of dependencies

~~~text
screen / visual components
           |
           v
feature UI hook/presenter
           |
           v
application use case  ---------->  injected read/write ports
           |                              ^
           v                              |
pure domain model <---------------- adapter (HTTP / SQLite / native)
~~~

- Domain contains invariant validation, identity/quantity/sale-state transitions, but no React hooks, global state, fetch, Android bridge or UI strings.
- Application owns use-case orchestration and cancellation/session snapshots; accepted port interfaces are narrow and mockable.
- Infrastructure is a replaceable implementation of ports, never a source of authority for price/role/payment beyond server/device proof.
- UI renders typed outcomes and state. It does **not** compute fiscal money from JavaScript floating-point or trigger a financial provider directly.
- Feature-to-feature imports require an explicit public model/use-case, avoiding cycles and giant `shared` dumping grounds.

## Three state categories: do not mix them

| Category | Examples | Correct owner |
| --- | --- | --- |
| Ephemeral presentation | open modal, keyboard focus, active tab, filtered list | component / local React state |
| Scoped server data | authorized merchant/store/terminals, identity lookup, canonical quote in future | typed HTTP client/use case with explicit origin, token, actor, store, terminal and cache invalidation |
| Durable financial obligations | transaction ID, pending charge, UNKNOWN, reconciliation, outbox | atomic SQLite/native journal **and** backend authoritative status/state machine |

Never persist a client-only unpriced basket as if it were a confirmed sale. Do not treat a regular cache as durable payment evidence. Use status-only recovery after an uncertain provider response; never replay a payment POST automatically.

**Libraries:** React Navigation, TanStack Query, Zustand or similar may improve navigation, server caching or UI state **after dependency review**. They are NOT installed/approved simply because this document mentions them. Start with the current React/RN/Jest stack and add libraries only via focused issue, migration tests and Android compatibility proof. No Expo.

## Code refactor sequence (nonfunctional changes first)

### M1 — App shell split, source-compatible

- Extract `AppProviders`/bootstrap, `CashierNavigation`, `ScopeHeader`, `HandheldLayout` and `TabletLayout` from `PosAppShell` incrementally. Keep existing navigation route IDs, component testIDs, login/logout/reset and default-off financial states until migration tests pass.
- Screen selection must not accidentally preserve previous merchant/store/terminal basket or stale async response. Add wrong-scope, logout, token rotation, device resize, back-button and component unmount tests.
- **PR review:** no new operation or payment readiness exposed. Exact-head Jest/type/source CI; native build if routing/Android config changes.

### M2 — API client decomposition behind compatibility façade

- Retain `createPosApiClient` and existing DTO/decoder exports initially; move coherent endpoint groups (identity/context; catalog/drafts; terminal; reporting/recovery) to independent typed modules with one shared transport/timeout/HTTPS boundary.
- Keep strict HTTP error mapping, origin validation, 401/403, stale-session handling, UUID validation and request fields. Compare payloads against backend OpenAPI source, not speculative endpoints.
- Gradually migrate call sites in single-feature PRs; delete façade only after all import consumers/tests change. Verify exact endpoints, error envelopes and no accidental financial POST exposure.

### M3 — Design primitives and screen composition

- Extract reusable controls and status semantics described in [retail design plan](../design/RETAIL_POS_DESIGN_SYSTEM_PLAN.md).
- Make cashier layouts adapt via same underlying domain models; choose market/apparel presentation explicitly. No separate basket logic for tablet vs handheld.
- Scanner adapters publish normalized scan intent to application layer; source event double-Enter/debounce and physical device evidence remain distinct.

### M4 — Device and offline capability boundaries

- Declare a port for each **proven** scanner/scale/printer/payment terminal capability. Vendors implement adapters only with approved license, SDK docs, ABI/Android/RN compatibility and signed device evidence.
- Store immutable transaction scope and metadata atomically in SQLite for future authorized flows; enforce idempotency and process-death tests. Device-connected != provider-authorized.
- Do not add money movement or enable provider flags as part of structural refactor.

### M5 — Feature-by-feature legacy parity

- Once contract + provider evidence exists, introduce server-authoritative quote, quantity/stock, checkout, payment lifecycle, receipt, refund and extended LEG modules as independent tested features. Exact mapping and gates live in [legacy playbook](../legacy-parity/LEGACY_FEATURE_EXECUTION_PLAYBOOK.md).

## Code-review checklist

- Can a pure domain test run without React Native/device/HTTP? Does the UI avoid domain calculations duplicated across layouts?
- Can a stale response from old origin/user/store/terminal update the screen? Does a rotated token revoke prior response validity?
- Is payment/sale/receipt status represented independently? Is UNKNOWN fail-closed with status inquiry only?
- Are legal minor units, VAT, stock and weighed quantities taken from verified contracts rather than a guessed local conversion?
- Does new component usage meet semantic, 56dp target and responsive test coverage? Are existing API signatures and testIDs preserved?
- Does this PR prove source-level change only, or also staging/device? State the difference.

## Tests, compatibility and rollbacks

- Minimum: `npm test`, `npm run lint`, TypeScript checking using repository-established commands, negative authorization/async-state tests and existing source/HTTPS gates.
- Android debug compilation and on-device scanner/scale/print/process-death tests are separate evidence when touched. Do not claim runnable APK merely because JS unit tests pass.
- Keep scope changes small and revertible; never combine navigation rewrite, financial state activation and device SDK upgrade in one PR.

