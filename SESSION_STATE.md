# FAC POS | Current handoff snapshot

As-of 2026-12-17 inspection, before documentation-only commits. NOT live state.

- Backend main inspected: a10609502065076086a275a6142ed499cc2ae2cd; 0 open PRs, 62 open issues.
- Mobile main inspected: c8bc74e41b79f8100c1467c2a4b2c2bf16cac7cc; 0 open PRs, 96 open issues.
- Latest CI on these heads: NOT CHECKED in this documentation session. No manual CI dispatch; docs commits use skip ci. Do not treat this as test success.
- Current next actions: read [execution queue](docs/agent/EXECUTION_QUEUE.md), verify live PR/issue/CI state, inspect backend #178 and mobile #327 current code and linked evidence, prepare issue-specific implementation brief before coding. Choose independent unblocked work; no financial activation or external ERP/PMS/HYBRID sourcing.
- Real device, staging, certified provider and business acceptance remain separate gates. No production changes.
- Historical snapshot below retained for audit only; its old next actions and counts are superseded.

---

# FAC POS | NEWEST VERIFIED KASA DEVELOPMENT HANDOFF

**POS-INT-011 snapshot, 2026-11-29T12:01:47.160Z UTC.** This verified checkpoint is the first page to read after root AGENTS/AI_HANDOFF. The historical POS-INT-010 and older records below are **outdated snapshots, retained for context**. None of these dates imply live current CI or physical product acceptance.

## Mandatory agent start/resume order

1. [AGENTS.md](AGENTS.md) → [AI_HANDOFF.md](AI_HANDOFF.md) → this [SESSION_STATE.md](SESSION_STATE.md) → [session protocol](docs/agent/SESSION_PROTOCOL.md).
2. Read latest committed [agent session](docs/agent/sessions/2026-11-29-pos-int-011-source-checkpoint-mobile.md), recent PR comments and linked issues; inspect current PROJECT_STATUS, IMPLEMENTATION_PLAN, source and frozen legacy reference for your chosen task.
3. **Always re-fetch** both repos' live main refs, open PRs, PR HEAD SHA, same-head GitHub Actions and device/provider evidence before coding/merging. Dated docs/memory and one green run on a different SHA cannot authorize a merge. At START/DURING/END persist agent session and PR/issue handoffs.

## Verified repository state at this snapshot

| Field | Evidence |
| --- | --- |
| Mobile main | `5bb16af2d0a0d202f37d533492a49176ed585c30`, exact GitHub compare to main **identical** |
| Backend main | `12497075e0dc86341c944021bdd1f64444a725fb`, exact GitHub compare to main **identical** |
| Open PRs | **0 mobile / 0 backend** before this POS-INT-011 docs branch PR |
| Current handoff issue | [#211](https://github.com/kemallaydn/fac-pos-mobile/issues/211) documentation only |
| Backend changes in this Kasa UI batch | **None**; no provider price/stock/VAT, real quote, PSP/fiscal or payment flag enabled |

## Three new source milestones merged on tested exact PR HEAD

| Mobile PR and actual source | Exact PR head, both required Actions checks | Final main squash SHA |
| --- | --- | --- |
| [#207](https://github.com/kemallaydn/fac-pos-mobile/pull/207) POS-UX-009: phone Kasa pinned **unpriced, disabled** summary; scrollable recent identities and undo preserved | `9c3aa8de6fcc0650823561faef00de6c8b1c64bb`; JS `46239313013` **SUCCESS**, source contracts `46239313030` **SUCCESS** | `9332ef55abde0c44008c5a38aa53b76bb4ceef72` |
| [#208](https://github.com/kemallaydn/fac-pos-mobile/pull/208) POS-DS-006: 20 actual light/dark theme WCAG AA normal-text contrast pairs at ≥4.5:1 | `603856c3d71381f62abcbc2d23c0e1579c3f55fe`; JS `46259623642` **SUCCESS**, source contracts `46259623639` **SUCCESS** | `83dce12d43e3d61ee98d3e8489676a6c2eff0fed` |
| [#210](https://github.com/kemallaydn/fac-pos-mobile/pull/210) POS-UX-010: hide phone Kasa pinned status during native software keyboard show; restore on hide, cleanup subscriptions | `c0765c325dc7e0331db709cae40759a8b58f8e23`; JS `46259900449` **SUCCESS**, source contracts `46259900643` **SUCCESS** | `5bb16af2d0a0d202f37d533492a49176ed585c30` |

Prior #200/#202/#203 shared components, scanner #198 and historical status milestones remain committed and described below. **PR #207's original bad Jest head was repaired**: old unscoped/scrollable product feedback is not removed; only the pinned count/unavailable-money status lives outside the scroll. PR #208 was safely reconciled after #207 and both checks re-run on the new head; #210 was based on their merged main.

## What remains NOT validated or authorized

- [Market Kasa epic #164](https://github.com/kemallaydn/fac-pos-mobile/issues/164), [phone UX LEG-131 #154](https://github.com/kemallaydn/fac-pos-mobile/issues/154), [scanner-first LEG-134 #157](https://github.com/kemallaydn/fac-pos-mobile/issues/157), [legacy scanner Enter LEG-010 #78](https://github.com/kemallaydn/fac-pos-mobile/issues/78), [theme and accessibility LEG-137 #160](https://github.com/kemallaydn/fac-pos-mobile/issues/160), [terminal trust #177](https://github.com/kemallaydn/fac-pos-mobile/issues/177), [phone IME issue #209](https://github.com/kemallaydn/fac-pos-mobile/issues/209): **OPEN** for their separate full acceptance.
- **NOT RUN on real hardware:** 360/480/768/1100/1280dp screenshots, Android keyboard show/hide and IME resize/overlay, scanner wedge/no-focus/Enter, 80-line basket performance, 200% font, TalkBack and physical contrast. A 4.5:1 token test does not certify entire rendered Android UI.
- **NOT ENABLED / NOT APPROVED:** actual PMS price, stock/weight/VAT/campaign rules, signed sale quote and expiry, paired certified terminal, PSP/TMS financial command, fiscal/printer receipt and provider staging E2E. A catalog draft contains identities only; displayed payable amount stays unavailable and payment disabled. Never auto-retry UNKNOWN/HOLD money.

## Next three safe agent actions

1. Inspect **live** PR queue and exact-head workflow results before creating another independent issue-driven source PR. Use one issue per bounded feature, record START/IN_PROGRESS/PAUSED_CI/COMPLETED and link source/test/CI.
2. Collect **real supported Android test evidence** from operator for scanner focus, software keyboard events, 200% font/TalkBack, phone/tablet screenshot and run matrix; mark each gate PASS/FAIL/NOT RUN without inventing certification.
3. Continue the 145-row LEG inventory via approved provider contracts and small independent PRs; keep backend as sole financial authority and all money flows fail-closed until verified.

---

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

