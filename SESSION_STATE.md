# FAC POS | CURRENT VERIFIED AGENT HANDOFF

**As of 2026-11-28T22:26:49.014Z (UTC), POS-INT-010 snapshot.** This top section supersedes older, dated snapshots below. It is **not a live dashboard**: verify GitHub PR/main/CI again before making changes or merging.

## Mandatory discovery order

1. [AGENTS.md](AGENTS.md) → [AI_HANDOFF.md](AI_HANDOFF.md) → this `SESSION_STATE.md` → [session protocol](docs/agent/SESSION_PROTOCOL.md).
2. Read newest `docs/agent/sessions/` checkpoint and linked PR/issue comments, then `PROJECT_STATUS.md`, `IMPLEMENTATION_PLAN.md` and source/legacy contracts for the selected issue.
3. Query **both repos' live main, open PRs, exact PR head SHAs and required workflow runs** before work; live GitHub/provider/device evidence overrides all dated notes. At work START/DURING/END persist a unique session file and PR/issue handoff.

## GitHub truth verified at this snapshot

| Field | Verified evidence |
| --- | --- |
| Mobile main | `35867a4f0ae9395e1456e7d4b04b9d00bbfd216a` (compare with `main` returned identical) |
| Backend main | `12497075e0dc86341c944021bdd1f64444a725fb` (compare with `main` returned identical) |
| Open mobile/backend PRs | 0 / 0 **before this docs-sync issue #204 PR** |
| Open mobile issues | **At least 100**; GitHub issue search capped results at 100, exact total **NOT VERIFIED** |
| Open backend issues | 64 returned by live issue search (below query cap) |
| Current docs sync | [POS-INT-010 issue #204](https://github.com/kemallaydn/fac-pos-mobile/issues/204); [session checkpoint](docs/agent/sessions/2026-11-28T2226Z-pos-int-010-mobile.md) |
| Source status | Zero new backend code, financial or native changes in this mobile UI source batch |

## Latest green-CI merges (source acceptance ONLY)

| Merged PR | Exact verified PR head | Required JavaScript / source contract CI | Main squash SHA |
| --- | --- | --- | --- |
| [#200](https://github.com/kemallaydn/fac-pos-mobile/pull/200), POS-DS-005 Kasa `PosEmptyState` | `aa154dbeb719e570415d0fdd414baead7cd04d39` | JS `46195660945` SUCCESS; contracts `46195660960` SUCCESS | `4a1adaef94470f53d8249ff1a31041793957b139` |
| [#202](https://github.com/kemallaydn/fac-pos-mobile/pull/202), POS-ARCH-003 `CatalogBasketLine` | `402b6ea20d8bbd0ec8c5c474a15c4a752f472397` | JS `46196218609` SUCCESS; contracts `46196218588` SUCCESS | `afb641b094c81100170217e5e7deec05a5286ad7` |
| [#203](https://github.com/kemallaydn/fac-pos-mobile/pull/203), POS-REF-001 shared terminal list | `06d3bdfd1af9aa97407cd82d7481f133792f32ec` | JS `46196448949` SUCCESS; contracts `46196448983` SUCCESS | `35867a4f0ae9395e1456e7d4b04b9d00bbfd216a` |

Other earlier source milestones: Kasa layout #192, scanner/focus #198, shared Design System #186/#190/#194 and Fiyat Gör warning #196 are already merged. **Do not assume their existence closes the corresponding legacy feature or device/provider gate.**

## Active blockers, truthful acceptance levels

- **Source UI delivered, NOT device accepted:** responsive phone/768–1280dp market Kasa, unpriced/scoped basket and quantity controls, keyboard-wedge Enter, terminal radio selections and accessible caution/empty states. Actual Android on-device screenshots, TalkBack, 200% font, 80+ line performance, scanner focus/IME and visual contrast tests **NOT RUN**.
- **Legacy parity OPEN:** [LEG-010 scanner/Enter #78](https://github.com/kemallaydn/fac-pos-mobile/issues/78), [LEG-134 scanner-first focus #157](https://github.com/kemallaydn/fac-pos-mobile/issues/157), [POS-REF-001 terminal state #177](https://github.com/kemallaydn/fac-pos-mobile/issues/177) and [modern Kasa epic #164](https://github.com/kemallaydn/fac-pos-mobile/issues/164). Legacy vendor scanner event and 500ms raw-key modes are not ported/certified; read pinned source before claiming equivalence.
- **Financial/device acceptance NOT ENABLED:** no provider-authorized PMS price/stock/VAT quote, physically certified POS/scale/printer, PSP/TMS/fiscal/receipt or approved staging payment E2E. A read-only terminal list is NOT an authorized transaction; user-visible amounts stay unavailable and payment buttons disabled. UNKNOWN/HOLD must not trigger automatic retries.

## First actions for next agent

1. Recheck live GitHub PR/CI and read [latest market epic checkpoint](https://github.com/kemallaydn/fac-pos-mobile/issues/164), plus [agent session protocol](docs/agent/SESSION_PROTOCOL.md). If any pending PR reappears, require both workflows green at **its exact current HEAD**; source merges already listed above are completed.
2. Get **actual supported Android phone/tablet scanner and accessibility evidence** from the operator (sanitized screenshots, build SHA, device/Android version). Log PASS/FAIL/NOT RUN on #78/#157/#164/#177, not inferred success.
3. Pick the next **non-monetary** LEG/POS issue, inspect real current UI/backend/legacy contracts and implement a small PR with tests while keeping provider/financial gates closed until approved real evidence.

---

## POS-ARCH-002 latest verified snapshot | 2026-11-28T22:08:48Z UTC

**This snapshot is not live state.** Verify current GitHub, PR head and run IDs before any merge.

- Mobile `main`: `52e465b8732938346f80806bb1cbe6a53967e9a7` after [PR #196](https://github.com/kemallaydn/fac-pos-mobile/pull/196), with both exact-head JS and source-contract checks completed SUCCESS. Earlier responsive market Kasa #192 and connectivity #194 also merged.
- Mobile open PRs 0, backend open PRs 0 **at snapshot time before new scanner PR**; mobile open Issues 100 (including newly opened [POS-ARCH-002 issue #197](https://github.com/kemallaydn/fac-pos-mobile/issues/197)). Backend main `12497075e0dc86341c944021bdd1f64444a725fb` last observed in previous workflow, **NOT RECHECKED** in this session.
- In-progress scanner source refactor on branch `refactor/pos-arch-002-catalog-barcode-input`, with [agent session checkpoint](docs/agent/sessions/2026-11-28T2208Z-pos-arch-002-mobile.md). No backend or monetary changes.
- Next: issue-linked source PR, exact-head mobile JS/Jest/TypeScript/source CI, then safe merge if all green. Real keyboard-wedge, Android, accessibility and provider testing remain **NOT RUN**; #78/#157/#164 not closed by this source PR.

---

## Latest verified agent snapshot | 2026-11-28T21:51:39Z UTC (POS-UX-008 START)

This **newer verified snapshot** supersedes the older date-specific status below; always query live GitHub again before changes.

- Mobile `main`: `209753d80dad1025602275a3b89d4e8237955cc6` after [#188](https://github.com/kemallaydn/fac-pos-mobile/pull/188) and [#190](https://github.com/kemallaydn/fac-pos-mobile/pull/190) CI-green squash merges. Prior Design System PR #186 also merged.
- Backend last verified main: `12497075e0dc86341c944021bdd1f64444a725fb`. No backend code changes in POS-UX-007.
- **Open PRs checked:** mobile 0, backend 0 *before* opening new market layout PR. **Open issues checked:** mobile 100, backend 64. Both counts are snapshots, not live subscriptions.
- Active source branch `feat/pos-ux-008-responsive-market-cashier` for [issue #191](https://github.com/kemallaydn/fac-pos-mobile/issues/191), developer start/checkpoints at [2026-11-28T2150Z-pos-ux-008-mobile.md](docs/agent/sessions/2026-11-28T2150Z-pos-ux-008-mobile.md).
- **Current next actions:** finish source/QA tests and PR; check exact-head GitHub CI and merged status; no kiosk/handheld provider/device/staging acceptance from source CI. Follow [agent protocol](docs/agent/SESSION_PROTOCOL.md).

---

# FAC POS Mobile | LAST VERIFIED project snapshot

**As-of: 2026-11-28T18:57:28Z (UTC). This is a committed snapshot, NOT live GitHub state.** The successor must first use [AGENTS.md](AGENTS.md) -> [AI_HANDOFF.md](AI_HANDOFF.md) -> [agent session protocol](docs/agent/SESSION_PROTOCOL.md) and then verify actual GitHub main, PR heads, CI and issue statuses. Never infer that the numbers below still hold.

## GitHub facts at snapshot time

| Field | Last verified |
| --- | --- |
| This repo | [kemallaydn/fac-pos-mobile](https://github.com/kemallaydn/fac-pos-mobile) |
| Main after documentation PR merge | `e7972f173302b6f7205dd7dfd955d7058faac97a` |
| Other FAC POS main | `5555ef34f693332387904c2285a25181c5c72e5c` |
| Open PRs in this repo | **0** (checked after prior docs merge, before POS-INT-009 PR) |
| Open issues in this repo | **96**, including incomplete LEG acceptance |
| Both-repo open issue snapshot | Mobile **96** + Backend **64** = **160**; counts will change |
| Prior AI docs milestone | [Mobile PR #183](https://github.com/kemallaydn/fac-pos-mobile/pull/183) and [Backend PR #167](https://github.com/kemallaydn/fac-pos-backend/pull/167) squash-merged after exact-head CI success |
| Current handoff improvement | **POS-INT-009 in progress** on `docs/pos-int-009-agent-session-resume`; latest actual branch/PR state must be fetched |

## Product delivered versus not delivered

- **Source infrastructure exists:** RN CLI TypeScript mobile shell, read-only identity catalog/basket/scoped session, terminal selection and recovery scaffolding; Java 25 Spring Boot backend authorization, tenant/store/terminal boundaries, catalog identity, pure price/quantity models, persisted review/recovery boundaries. Inspect actual files before treating any workflow as complete.
- **Incomplete external gates:** authoritative PMS price/stock/tax and weighed-product rules; signed live quote; certified PSP/TMS/fiscal transactions; scanner/scale/payment terminal/printer validation; authenticated real staging E2E and operator/business release. **Do not enable finance or treat a successful mock as proof.**
- **Existing UI target:** supermarket/market-first Kasa responsive phone/tablet, common accessible design tokens and components, same domain for apparel and handheld; current `PosAppShell.tsx` and `PosApiClient.ts` are refactor candidates, not green-lit rewrites.
- **Legacy parity:** 145 atomic `LEG-###` issues are a scoped acceptance register; source-only PRs leave full behavior/device/provider acceptance open.

## Current priority / next safe work

1. Complete and verify **POS-INT-009 agent discovery and durable session checkpoint** in both repos; use [session checkpoint](docs/agent/sessions/2026-11-28-pos-int-009-mobile.md) and GitHub PR for exact status.
2. P0 Mobile shared Design System components and market-first Kasa source-safe layouts with screenshot/QA evidence, plus small behavior-preserving AppShell/API client refactors.
3. Continue other safe LEG issues against pinned source and exact real backend contract, coordinate companion mobile/backend PRs, and leave provider/device acceptance explicitly blocked when missing.

## Where successor reads live continuation

- **Start:** [AGENTS.md](AGENTS.md), [AI_HANDOFF.md](AI_HANDOFF.md), [session protocol](docs/agent/SESSION_PROTOCOL.md).
- **Last handoff:** latest committed record under `docs/agent/sessions/`, particularly [POS-INT-009 Mobile session](docs/agent/sessions/2026-11-28-pos-int-009-mobile.md) while that task is active.
- **Historical detail:** [PROJECT_STATUS.md](PROJECT_STATUS.md) and [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).
- **Live state:** GitHub PRs, issues, review comments, exact-head CI and real code, in **both** repos.

**Ownership rule:** only update this file for a verified, committed milestone; write work-in-progress changes to the unique session file and PR/Issue comments. This prevents parallel PRs overwriting one global status.

