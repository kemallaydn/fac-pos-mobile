# Mobile architecture v0

## POS-ARCH-003 | One Kasa with optional external providers (2026-12-01)

**Product direction approved, runtime work not implemented.** Mobile never connects directly to ERP/PMS or chooses its authority. Backend resolves merchant/store/capability INTERNAL, EXTERNAL or HYBRID policy; Kasa/Fiyat Gör and unpriced drafts share one backend client, with no silent fallback or locally inferred price/stock. See [mobile contract and phased plan](docs/architecture/POS_ARCH_003_MULTI_SOURCE_CASHIER_MOBILE.md) and [backend canonical design](https://github.com/kemallaydn/fac-pos-backend/blob/main/docs/POS_ARCH_003_MULTI_SOURCE_CATALOG_PRICING_INVENTORY.md). No payment/device/production access granted by this decision.


## Target layers
app/navigation, screens, features, domain, application, data/repositories, infrastructure/http, infrastructure/sqlite, integrations/legacy, integrations/devices/{vendor}, design-system.

React Native CLI + TypeScript, Android first. Use react-navigation or supported equivalent only after native app bootstraps. Use repository interfaces for sales, products, terminal and payments. Backend API contract is source of truth; vendor bridges normalize native responses into typed domain events.

## Financial flow (proposed)
Customer basket -> immutable price quote -> provider payment intent -> provider confirmed / uncertain -> sale record persisted -> receipt generated/printed -> outbox synchronized -> reconciliation complete.
On provider timeout: show pending/uncertain, query provider state, do not trigger a duplicate payment. Durable journal state must survive process death.

## Offline approach
SQLite transactions persist journal and outbox atomically where applicable; background worker processes only permitted transitions. Network availability alone is not proof that backend is reachable. Use exponential backoff with jitter, bounded attempts, dead-letter/manual review and idempotency keys.

## UI
Reusable typography, semantic spacing, colors, form widgets, payment status, keypad, barcode input and terminal responsiveness. Accessibility and hardware keypad/buzzer/receipt feedback must be validated. Keep UI free of provider endpoint details.

## Device compatibility
Do not directly copy legacy .aar/.jar/.so binaries or signing keys. Verify licenses, ABI, min/target SDK, AGP, Android requirements, native bridge & new-architecture support with manufacturer docs and hardware.

## POS-INT-008 | Incremental architecture execution

The **approved target direction** for retail-profile UI and feature boundaries is documented in [docs/architecture/MOBILE_ARCHITECTURE_EVOLUTION.md](docs/architecture/MOBILE_ARCHITECTURE_EVOLUTION.md). The detailed AI issue/design/CI/acceptance sequence lives in [AI_HANDOFF.md](AI_HANDOFF.md) and [docs/AI_DELIVERY_WORKFLOW.md](docs/AI_DELIVERY_WORKFLOW.md). Keep this document's existing financial safeguards.

At this review, `PosAppShell.tsx` still combines local navigation, session and basket orchestration; `PosApiClient.ts` is a large typed HTTP boundary, and `posTheme.ts` already provides responsive and light/dark primitives. **These are as-is observations**. New provider/state/navigation libraries and the full target folder tree are **not claimed implemented**. Split by tested compatibility PRs rather than a one-shot rewrite; preserve unpriced identity-only basket and closed financial/device capabilities.
