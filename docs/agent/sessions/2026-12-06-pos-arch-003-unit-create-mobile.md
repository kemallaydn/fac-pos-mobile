# FAC POS Mobile Session — B1.20 manual unverified unit definition proposal form

- UTC date: 2026-12-06, state STARTED
- Agent: ChatGPT connected GitHub; local worktree/terminal unavailable.
- Branch feat/pos-arch-003-unit-proposal-create-mobile-20261206, mobile main SHA b572008beac9d08232018545bcf99bfa434d9719; backend current main 9ac01d0986bd984a2f7403bee08f1793d31d4760.
- Parent mobile epic #327, backend #178. Read-only unit UI #351 merged with green JS + Source Contracts as b572008beac9d08232018545bcf99bfa434d9719.
- Backend dependency #244 is OPEN and Java/PostgreSQL CI queued; default-OFF unit POST. Related #242 historical stock observation POST branch reconciled and queued. Do not merge mobile until backend #244 full CI green and merged, and mobile exact-head CI green.
- Scope: manual OWNER/MANAGER proposal form with uppercase 1..16 code, COUNT/MASS/VOLUME choice, integer 0..6 proposed fractional digits, strict single-shot typed POST; client must reject other tenant/APPROVED/scale/price/stock fields. Stale session and duplicate/uncertain write protections.
- Explicitly no approved scale, converted or sellable stock, pricing, checkout, fiscal/payment or provider/ERP activation. Default-OFF features unchanged. Local TypeScript/Jest/Android and device/staging NOT RUN.
- Next: add typed client, UI and negative tests, update status, open PR, inspect exact-head CI and backend dependencies.

## 2026-12-06 checkpoint | PAUSED_CI

- Code: `src/infrastructure/http/PosApiClient.ts` new `proposeInternalUnit` strict one-shot POST/201/no-store and typed allowlist; new `src/features/catalog/InternalUnitProposalCreatePanel.tsx`, mounted inside `InternalUnitProposalPanel.tsx`. Existing admin list/GET unchanged.
- Focused Jest tests: `__tests__/InternalUnitProposalCreateClient.test.ts` and `__tests__/InternalUnitProposalCreatePanel.test.tsx` cover malformed 5-field payload, forged APPROVED/tenant/scale/stock response, 401/403/409/timeout, duplicate press and stale A→B→A. `PROJECT_STATUS.md` updated.
- Latest branch commit before checkpoint `bb187059d095697534e4d5bd407780845b64bd83`. Local JS/TS/ESLint/Jest and real Android/staging NOT RUN; exact-head mobile JS + Source Contracts must succeed before squash merge.
- Backend PR #244 unit POST not merged, status CI QUEUED at [#47661966021](https://github.com/kemallaydn/fac-pos-backend/actions/runs/47661966021). Backend concurrent #242 stock observation branch HEAD `cca4e64a3a4fc73445b71bbf62640e698e9d052d` Verify #47661499060 QUEUED behind main test. No local production flag enabled.
- NEXT: open mobile PR; inspect both exact-head mobile workflows, repair failures, then wait backend #244 green/merged before mobile merge. Do not infer available stock, certified units or cash register capability.

## Reconciliation | 2026-12-07
- Mobile #353 merged after full successful exact-head JS/Contracts as `c1284d166654939375fbf13ae1848222a829fd8a`. Combined its stock observation POST with this unit proposal POST into the same HTTP client, retaining both. Prior #352 TypeScript failed, original job logs expired in GitHub; new head CI mandatory.
- Backend #244 unit proposal POST still open and its prior compile failed; do not merge mobile before backend confirmed success and merged.
