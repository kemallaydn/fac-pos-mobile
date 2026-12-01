# POS-ARCH-003 | INTERNAL / EXTERNAL / HYBRID sourcing (mobile)

## STARTED 2026-12-01T13:29:42.677Z
- GitHub-connected documentation-only session. Repo `kemallaydn/fac-pos-mobile`, working branch `docs/pos-arch-003-multisource-mobile`, exact baseline main `5b75829e0bc262de0dcc2b065e39acd0f53dd63b`, partner main `7472b84857b5b79d3b845c3312c731fd0c91204f`; PR lists verified EMPTY for both repos at start.
- Scoped issue: #325 in this repo. Companion issue: #176 in the partner repo. Approved user product decision: merchant with/without external ERP/PMS works via one FAC POS backend and one mobile. Internal product/price/stock data is first-class; external PMS is optional; hybrid mixes specifically authorized capabilities, not untracked monetary rows.
- Read `AGENTS.md`, `AI_HANDOFF.md`, historical `SESSION_STATE.md`, `docs/agent/SESSION_PROTOCOL.md`, architecture/API/business rules/plans and latest project state. Historical snapshots are stale compared with live GitHub. No checked-out files or local uncommitted state touched (connector only).
- Existing code source truth: backend holds read-only identity/PMS port and disabled external PMS transport; internal ERP product/price/stock management and certified money/stock workflows are NOT COMPLETE. Mobile uses backend typed identity-only lookup; cannot infer financial authority.
- Scope: author architecture ADR, phased backend/mobile rollout and acceptance matrix; link from architecture, handoff and implementation plan; add status and this session record. NO Java, TypeScript, endpoint, Flyway/DB, deployment secret, production flag, PSP, device or pricing runtime changes in this PR.
- Financial/device gates stay OFF: no approved PMS contract, real scale/scanner, TMS/PSP/receipt/fiscal or authenticated staging acceptance. Exact-PR-HEAD CI required before merge; local checks NOT RUN.
- First next actions: write ADR and cross-link roadmap, open a docs-only PR, inspect CI and merge only on completed SUCCESS.

## CHECKPOINTS

## CHECKPOINT 2026-12-01T13:31:53.289Z | DOCS AUTHORED, CI NOT RUN

- Created `docs/architecture/POS_ARCH_003_MULTI_SOURCE_CASHIER_MOBILE.md` linked to canonical backend ADR with one mobile API, explicit unavailable/HOLD/quote states, source-policy/admin boundaries, phased M1-M6 plan and device/provider test matrix.
- Linked in AGENTS, AI_HANDOFF, ARCHITECTURE, IMPLEMENTATION_PLAN and PROJECT_STATUS. Companion backend issue #176. No code, flags, SDK, endpoints, secrets or payment released.
- Exact PR HEAD JavaScript and Source Contracts CI required after PR creation. Local TS/ESLint/Jest NOT RUN, real device and provider staging NOT RUN.

## TRACKING CHECKPOINT 2026-12-01T13:33:41.337Z

- Docs-only issue and PR are separate from durable implementation epic tracking: backend [#178](https://github.com/kemallaydn/fac-pos-backend/issues/178), mobile [#327](https://github.com/kemallaydn/fac-pos-mobile/issues/327); keep both epics OPEN until implementation is independently accepted.
- Linked epic records directly from ADR and implementation plan. This changes PR HEAD, so earlier CI runs are stale and fresh exact-head CI must complete before merge.
