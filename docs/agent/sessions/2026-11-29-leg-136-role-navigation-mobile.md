# LEG-136 | Verified role-scoped read-only POS navigation | START

| Field | Evidence |
| --- | --- |
| Agent / interface | ChatGPT, connected GitHub source API |
| State | STARTED |
| UTC | 2026-11-29T12:47:43.862Z |
| Repo / branch | kemallaydn/fac-pos-mobile / feat/leg-136-role-scoped-navigation |
| Mobile main | de37d8542e68fb290aa1dfb1ebe376dd613520ee (latest fetched; branch based on this exact SHA) |
| Backend main | bd32444b4d0d7fa699ac8655b135a68cc734156d (latest fetched) |
| Open PRs | 0 mobile / 0 backend, verified before branch |
| Linked issue | https://github.com/kemallaydn/fac-pos-mobile/issues/159 (LEG-136) |
| Legacy source (read-only) | mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Home/Tablet/index.js and src/screens/Home/settings.js |
| Resumed from | PR #214 merged to mobile main de37d854 |
| Root protocol | AGENTS.md -> AI_HANDOFF.md -> SESSION_STATE.md -> docs/agent/SESSION_PROTOCOL.md -> newest session -> current code/PR/issue |

## Characterization

Frozen legacy Home/Tablet builds menu from `total.settings.menu` and `menuSettings` and unconditionally appends price lookup, refund, collection, reports, other operations, customer operations; it can redirect SalesMain to Payment based on transaction presence. This is an **observed legacy menu configuration**, **not proof of safe server RBAC**. We must not copy its privileged native/vendor/financial routes, redirects or external BTNURL blindly.

## Proposed narrow source change

- Only the existing local nonmonetary four routes are affected. Preserve signed-out **disabled preview** and base URL Settings onboarding.
- With a session, require a valid nonexpired `/auth/context` user identity and an actually selected merchant/store from that same context before showing operational navigation. Show only Home + Settings if a store is missing/foreign or role is AUDITOR/unknown. Show Home/Kasa/Fiyat Gör/Settings only for scoped OWNER, MANAGER, CASHIER.
- A stale current route must resolve to Home when not in visible navigation; protect both handheld bottom nav and tablet sidebar and hide Kasa pinned dock. Expiry/logout returns to Home.
- Frontend menu is *presentation only*, not permission granting or server-side RBAC. The backend remains authoritative. No new endpoint, token persistence, vendor/native SDK, price, stock, payment, return, fiscal, financial retry, or permission elevation.
- Unit and component/Jest regression for explicit roles, expired/mismatched/foreign scopes, safe route fallback, light/dark/phone/tablet, logout/expiry, unchanged disabled-money actions.
- Update LEG-136 matrix N->P, source proof, PROJECT_STATUS, IMPLEMENTATION_PLAN. Leave issue #159 OPEN for security review, owner approval and physical/staging acceptance. Local Node/Android execution NOT RUN from GitHub connector; exact PR-head JS and source contracts mandatory before squash.

## NEXT

1. Implement pure route policy and wire shared menu/shell with minimal behavior change.
2. Commit tests and docs, open Refs #159 PR.
3. Review diff, verify exact PR HEAD both workflows SUCCESS and mergeability; repair failures if needed, squash only green. Session needs END or PAUSE checkpoint.

## CHECKPOINT | 2026-11-29T12:49:16.834Z | IN_PROGRESS, before PR

- Source committed: `src/app/navigation/posNavigationPolicy.ts` (in-memory verified context, role and store checks; signed-out onboarding preview), `PosNavigationMenu.tsx` optional restricted tabs and `PosAppShell.tsx` active-route guard plus lifecycle route resets. No backend, native SDK, money, remote routes or local persistence changes.
- Source/Jest tests committed: `__tests__/PosNavigationPolicy.test.ts` and `__tests__/PosNavigationRole.test.tsx`. Existing App tests intentionally kept with signed-out tab previews; existing payment disabled remain unchanged.
- Docs: `docs/design/LEG_136_ROLE_SCOPED_NAVIGATION.md`; matrix N→P source only; append-only PROJECT_STATUS and IMPLEMENTATION_PLAN.
- Pre-PR source commit `947a1d11c5033f42602a0e1b68a9a68cb07c273c`.
- Local Jest/TypeScript/Android NOT RUN (GitHub source API). Exact-head JavaScript (TS/ESLint/Jest) and source contracts CI required; no device/staging/audited RBAC evidence.
- NEXT: open `Refs #159` PR, inspect changed files, repair if CI fails, squash only exact-head both SUCCESS. Keep #159 OPEN.
