# LEG-136 | Source-only scoped role navigation for FAC POS

**Linked acceptance issue:** [LEG-136 #159](https://github.com/kemallaydn/fac-pos-mobile/issues/159). This document records a **partial UX guard**, not a reviewed permission design or a release-ready checkout.

## Characterized frozen legacy source

Read-only commit `mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718`:

- `src/screens/Home/Tablet/index.js`: `prepareMenu()` maps `total.settings.menu` through `menuSettings` and always appends `priceLookup`, `refundOperations`, `collections`, `reports`, `otherOperations`, and `otherOperationsCustomer`. Additional links can be created from `BTNURL`; `SalesMain` routing changes based on legacy payment state.
- `src/screens/Home/settings.js`: route catalog includes `SalesMain`, `RefundOperations`, `Collections`, `Reports`, and external/device-related options.
- This demonstrates **configuration-driven legacy visibility**. It does not establish safe, audited role-to-menu authorization for OWNER/MANAGER/CASHIER/AUDITOR. Never copy privileged routes, dynamic URLs, provider SDK calls or payment redirects into the new app without separate security/contract review.

## New controlled behavior

Existing React Native CLI application remains a four-tab **nonfinancial preview**. `src/app/navigation/posNavigationPolicy.ts` computes *displayed* local tabs from the in-memory, server-validated `PosSessionSnapshot` and selected merchant/store IDs only. It never trusts selectedStore display names, request body flags, payment provider/device state or token contents in the rendered UI.

| Session / canonical store role | Visible tabs |
| --- | --- |
| Signed out (unchanged onboarding preview) | Başlangıç, Kasa, Fiyat Gör, Ayarlar; authenticated operations and payments remain locked |
| Authenticated but no selected store, expired session, user-context mismatch, foreign store or missing merchant | Başlangıç and Ayarlar |
| Valid selected store; OWNER, MANAGER or CASHIER | Existing four tabs; no new operations authorized |
| Valid selected store; AUDITOR or unknown role | Başlangıç and Ayarlar; Kasa/Fiyat Gör hidden |

`PosNavigationMenu.tsx` takes an optional `visibleRoutes` list so its existing independent consumers retain prior behavior; `PosAppShell.tsx` supplies the scoped list on both phone bottom tabs and tablet sidebar. Critically, `activeRoute = resolveVisiblePosRoute(route, availableRoutes)` is used for **both navigation and route content/dock**, preventing an obsolete role/scope from leaving a hidden cashier screen mounted. Login, selection, logout and expiry reset the selected route to Home.

**Security boundary:** Hiding a tab does not establish permission or stop a direct backend request. The backend must still check active user, merchant, store, terminal and role on every endpoint. We deliberately do not design server-side AUDITOR permissions or unlock financial flows in this UI source slice. All payment/price/stock/terminal/receipt controls remain unchanged and disabled unless separately verified.

## Verification gates

- New `__tests__/PosNavigationPolicy.test.ts`: signed-out preview; no store/invalid/expired/foreign/mismatched contexts; all four known roles; runtime unknown role; deterministic stale-route fallback.
- New `__tests__/PosNavigationRole.test.tsx`: phone/tablet and light/dark available tabs; accessible 56dp; real AppShell + authenticated fake API context for AUDITOR and CASHIER; no token in rendered tree; logout and disabled checkout kept.
- Existing `__tests__/App.test.tsx`, `CashierScopeStrip.test.tsx`, auth/session and HTTP contract tests must remain green.
- **Required exact current PR-head** GitHub JavaScript baseline (TypeScript/ESLint/Jest/HTTP) + source contracts workflows **completed SUCCESS** before squash.
- Source-only evidence is **not** physical Android 360/480/768/1100/1280dp screenshots, 200% font/TalkBack, role downgrade in a real authenticated staging session, server RBAC audit, PSP/TMS/fiscal certification or payment release. All remain **NOT RUN**. Keep #159 OPEN for reviewed-RBAC and device/staging acceptance.

## Technical scope

No new API, native/SDK package, login flow, bearer persistence, vendor menu, public operation, financial action, or backend change. Existing `cashier-payment-disabled`, Checkout UNKNOWN/HOLD fences and isolated Settings manual ping are preserved. A source green result advances the LEG matrix to **P**, not full parity or release acceptance.
