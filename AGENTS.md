# Agent development rules — FAC POS Mobile

> **POS-ARCH-003 accepted product direction (2026-12-01):** One FAC POS Mobile app/one backend for INTERNAL, optional EXTERNAL ERP/PMS and approved HYBRID source policy. **Design only; priced internal stock/ERP and payment not implemented.** Read [mobile architecture](docs/architecture/POS_ARCH_003_MULTI_SOURCE_CASHIER_MOBILE.md) and [canonical backend ADR](https://github.com/kemallaydn/fac-pos-backend/blob/main/docs/POS_ARCH_003_MULTI_SOURCE_CATALOG_PRICING_INVENTORY.md) before changing catalog, price, inventory, unit, Kasa or provider UI.


> **MANDATORY FIRST ACTION (POS-INT-009):** Read [AI_HANDOFF.md](AI_HANDOFF.md), then [SESSION_STATE.md](SESSION_STATE.md), then [docs/agent/SESSION_PROTOCOL.md](docs/agent/SESSION_PROTOCOL.md) and the newest committed session/PR checkpoint **before** implementation. At work START, DURING milestones and END/PAUSE, commit a unique session record following [SESSION_TEMPLATE.md](docs/agent/SESSION_TEMPLATE.md). Verify both repos' live GitHub truth; old snapshots do not authorize merges or financial operations. For Claude/Gemini/Copilot/Cursor there are short project-specific pointer files; tools without auto-loading must be given this file explicitly.


Read README.md, PROJECT_CONTEXT.md, BUSINESS_RULES.md, API_CONTRACTS.md, ARCHITECTURE.md, IMPLEMENTATION_PLAN.md, PROJECT_STATUS.md before every substantial task.

Reference sources: read-only kemallaydn/mobile-sales-new (main @ 6e58d67e28e2383cfb5152a43b7ae5d874d92718), API provider fac-pos-backend.

1. Never rewrite, delete or push to the legacy repository; use it for mapping behavior and device SDK integration research only.
2. No Expo: use React Native community CLI and TypeScript. Generated Android/iOS skeleton must come from a verified CLI version. No manually fabricated build files.
3. Native POS integration must be isolated by vendor adapter; compatibility with modern RN/Android APIs requires hardware tests before declaring complete.
4. Never copy sensitive URL credentials, tokens, passwords, bank keys, Android signing keys or PII from the legacy repository.
5. Payment and sale states must be independent. Network timeout is an UNKNOWN/RECONCILIATION state, never implicit proof of failure or authorization to charge again.
6. Offline outbox records must be durable, idempotent and auditable. UI state is not a durable financial ledger.
7. Each PR has a task ID POS-MOB-### or POS-INT-###, a test or documented inability to test, and updated PROJECT_STATUS.md.
8. Preserve original workflows and edge cases by writing characterization tests before replacing old code. Capture screenshots of approved reference states, not production customer data.
9. Use tokens/components for UI; accessibility, tablet layout, large touch targets and terminal hardware input are mandatory.
10. No claim of working printer, barcode camera, POS, e-archive or payments until tested on supported device + backend.
11. Keep API DTOs in a versioned client layer and business state in separate domain modules; normalize legacy responses via adapters.
12. After meaningful work, update PROJECT_STATUS.md with PR/commit, verified tests, blockers, next tasks and source reference.

## POS-INT-008 | Mandatory next-agent start and retail delivery rules

**Start here:** [AI_HANDOFF.md](AI_HANDOFF.md). Its required execution details are in [docs/AI_DELIVERY_WORKFLOW.md](docs/AI_DELIVERY_WORKFLOW.md). Also read [retail design-system plan](docs/design/RETAIL_POS_DESIGN_SYSTEM_PLAN.md), [incremental mobile architecture plan](docs/architecture/MOBILE_ARCHITECTURE_EVOLUTION.md), and [145-LEG execution guide](docs/legacy-parity/LEGACY_FEATURE_EXECUTION_PLAYBOOK.md). These supplement, never replace, the permanent rules above.

13. **Issue-driven:** Each LEG-### is an acceptance target from the canonical 145-row matrix, not one empty PR per feature. Reuse real GitHub Issues. Small independent mobile/backend PRs may be parallel (usually 3–5), but avoid overlapping/stacked merges. Mark partial PRs with `Refs`, not `Closes`.
14. **Four-track plan:** Shared design system -> market-first Kasa reference (tablet/handheld; empty/loading/error/UNKNOWN/HOLD) -> full LEG feature-to-UI/API/test mapping -> independent device/provider/staging/security/fiscal acceptance. All tracks can overlap safely; **financial authority never follows from a finished mock or passing UI test**.
15. **One design system and domain:** market, apparel and handheld/tablet use layout/profile adaptations; do not fork authorization, pricing, tax, stock, sale or payment logic for a different visual profile. Reuse semantic tokens, accessible components and verified states; maintain 56dp touch target, large text and TalkBack checks.
16. **Refactor incrementally:** `src/app/PosAppShell.tsx` and `src/infrastructure/http/PosApiClient.ts` are current large compatibility surfaces. Extract one feature at a time, keep public route IDs/testIDs/DTO exports, strict scope cancellation and default-off payments. React Navigation/TanStack Query/Zustand are options only, not installed or automatically approved dependencies.
17. **Proof gate:** verify live repo/pr/head SHA and all required exact-head CI runs BEFORE merge. Document real TypeScript/Jest/HTTP/native tests and what is NOT RUN. Never claim real scanner/printer/scale/PSP operation without recorded operator evidence. Keep LEG Issues open until the applicable source, staging, device and business gates pass.
18. Keep `PROJECT_STATUS.md` and affected design/contract/matrix notes up to date in the PR. No secrets, vendor SDK binaries, fabricated canonical prices or automatic payment retry after an UNKNOWN result.
