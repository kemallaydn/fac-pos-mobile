# FAC POS Mobile | AI handoff and start-here guide

**Current execution queue:** Read [issue execution queue and mandatory implementation brief](docs/agent/EXECUTION_QUEUE.md) before selecting or implementing an issue. Live GitHub and approved rules supersede historical snapshots.

> **2026-12-05 USER CORRECTION:** The EXTERNAL ERP/HYBRID source direction from the wrongly pasted conversation is WITHDRAWN. Do not revive it. Continue independent POS cashier, internal catalog, inventory and payments with verified contracts only.




> **START / RESUME BEFORE ANY WORK:** Read [SESSION_STATE.md](SESSION_STATE.md) (last verified snapshot), [docs/agent/SESSION_PROTOCOL.md](docs/agent/SESSION_PROTOCOL.md) (mandatory start/checkpoint/end protocol), newest committed `docs/agent/sessions/` note and GitHub PR/Issue comments. Verify exact live main/PR/CI before believing any snapshot. **At START commit a unique session record; during material work update it; at END or PAUSE push the exact outcome, tests and 1–3 next steps.** If no Git write access, leave the same evidence in the PR/Issue discussion and report persistence limits.
> **Discovery:** Root [AGENTS.md](AGENTS.md) is the general entrypoint; `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md` and `.cursor/rules/fac-pos.mdc` are short tool-specific pointers, not guarantees of automatic reading. For any other AI, explicitly instruct it to start with root `AGENTS.md`.


Updated: 2026-11-28. **Read live GitHub state first. This file is a process specification, not a live CI/issue dashboard.**

## Mission and repositories

Move the **user-observable business capabilities** found in the read-only legacy `kemallaydn/mobile-sales-new` at pinned commit `6e58d67e28e2383cfb5152a43b7ae5d874d92718` into a secure, modern, Android-first retail POS:
- This repository `kemallaydn/fac-pos-mobile`: React Native **community CLI**, TypeScript, handheld and tablet experiences.
- `kemallaydn/fac-pos-backend`: Java 25, Spring Boot 4.1.2, PostgreSQL 16, Flyway, feature-first modular monolith, server-side authorization and canonical money authority.
- `kemallaydn/identity-login`: independent published shared library; **do not modify it** as part of POS work.
- The pinned legacy repository is **read-only**; its old security bugs, credentials, provider binaries and unsafe financial behavior are never copied.

The canonical [145-row legacy register](docs/legacy-parity/FEATURE_MATRIX.md) tracks atomic acceptance, not 145 finished features. Existing POS-* implementation issues can cover smaller slices. Issue counts, merged PRs and source-only checkboxes age quickly: **check GitHub, code, tests, and CI on each new session**.

## Read in this order before implementing

1. [AGENTS.md](AGENTS.md), [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md), [ARCHITECTURE.md](ARCHITECTURE.md), [BUSINESS_RULES.md](BUSINESS_RULES.md), [API_CONTRACTS.md](API_CONTRACTS.md).
2. [Current status](PROJECT_STATUS.md), [implementation plan](IMPLEMENTATION_PLAN.md), open Issues/PRs and exact-head workflow runs. Dated text in project-status files can be historical.
3. **How to execute:** [AI workflow and acceptance](docs/AI_DELIVERY_WORKFLOW.md).
4. **Design:** [modern cashier brief](docs/design/MODERN_CASHIER_BRIEF.md) and [retail design-system delivery plan](docs/design/RETAIL_POS_DESIGN_SYSTEM_PLAN.md).
5. **Mobile architecture:** [evolution plan](docs/architecture/MOBILE_ARCHITECTURE_EVOLUTION.md).
6. **Legacy migration:** [feature execution playbook](docs/legacy-parity/LEGACY_FEATURE_EXECUTION_PLAYBOOK.md), [delivery runbook](docs/legacy-parity/DELIVERY_RUNBOOK.md), [route and modal inventory](docs/legacy-parity/ROUTE_MODAL_SOURCE_INDEX.md) and [behavior catalog](docs/legacy-parity/BEHAVIOR_AND_CONTRACTS.md).
7. Backend agent starts from its own [AI_HANDOFF.md](https://github.com/kemallaydn/fac-pos-backend/blob/main/AI_HANDOFF.md) and local `AGENTS.md`.

## Nonnegotiable product decisions

- **One POS, multiple retail layouts:** supermarket/high-volume checkout first; apparel/other retail and handheld/tablet reuse the same domain and design-system components. Never split into separate business-rule implementations based on screen size.
- **Four delivery workstreams:** (1) shared design system, (2) market cashier phone/tablet reference UI including empty/loading/error/UNKNOWN/HOLD/denied/offline, (3) map every LEG entry to real mobile/backend code and tests, (4) separate hardware, staging, provider, fiscal and security acceptance.
- Feature-first architecture with lean clean boundaries. UI calls application/use cases; pure domain knows nothing about React, HTTP or SDK; injected ports isolate repositories and vendor adapters. Build a boundary when needed, do not scaffold empty layer trees.
- **Current state is not the target:** `src/app/PosAppShell.tsx` still owns navigation/session/basket/rendering; `src/infrastructure/http/PosApiClient.ts` is a large client. Split incrementally with unchanged behavior and regression tests. `react-navigation`, TanStack Query and Zustand are **proposals**, not installed dependencies as of this review; do not assume or add them without an explicit bounded PR and compatibility review.
- A scanned/identity-only product is **not** a priced sale. No client-calculated canonical price, implicit currency/tax or zero-price fallback. The backend alone may authorize canonical price, stock, role, terminal and signed quote after real evidence.
- Payment approved != sale recorded != fiscal receipt issued != printer success. Timeout/unknown payment result means **HOLD/reconcile using permitted status reads, never automatic repayment**. Do not turn on disabled financial/provider/terminal feature flags.
- Source/CI verification is not hardware certification. Physical terminal, scanner, scale and printer acceptance remains user/operator work with recorded evidence, never a fabricated PASS.

## Repeatable work loop

Pick a **real** open LEG/POS Issue and inspect its legacy source and current implementation. Record baseline and missing evidence. Plan a thin feature slice with API/device dependencies and responsive states. Implement plus tests on a branch; update docs/status without claiming acceptance. Open one reviewable PR (up to 3–5 **independent** PRs may proceed in parallel while CI runs). Verify exact PR head SHA, all required workflows completed successfully and review changes before squash merge. If CI is absent/queued/failing, do not merge. **Keep LEG Issue open** if its full acceptance or provider/device proof is missing; use `Refs #N` for partial work, `Closes #N` only after every gate.

## First execution batches, in dependency order

- **P0:** Audit existing design tokens, extract common accessible components and state primitives **without changing cashier capability**; create phone/tablet visual regression fixtures.
- **P0:** Split AppShell and HTTP client through compatible façade/tests; keep scope invalidation, stale-response guards, source IDs/testIDs, existing read-only behavior and release gates.
- **P0/P1:** Deliver market-first cashier shell and Fiyat Gör scanner/error/empty flows against **verified identity-only contracts** until authoritative PMS price/stock exists. Do not fake money.
- **P1+:** Once backend contracts and provider evidence are approved, connect quote, stock, discount and transaction lifecycle in gated slices. Additional LEG modules follow the register and runbook.
- **P5:** Staging E2E, native process-death, actual device certification, UX accessibility/performance and business sign-off.

A document/PR is evidence of an incremental delivery, not proof of a working retail checkout. If blocked, name the blocker and pick another independent issue; never substitute invented provider behavior.

