# POS-UX-062 | Safe server-owned diagnostic request ID for Kasa HTTP failures

State: STARTED | 2026-12-03 Europe/Istanbul
Repo: kemallaydn/fac-pos-mobile
Branch: feat/pos-ux-062-server-diagnostic-request-id
Observed mobile main: c7eb47fe230595b5ea551862dde9838fc03cd199; open mobile PR 0, backend PR 0.
Mobile #339 post-merge main CI JavaScript #46978717778 SUCCESS and Source Contracts #46978717720 SUCCESS.
Backend main b177407a34a96a1dee88294677714865698de57e; full main CI #46974415390 SUCCESS. Backend #220 has server-generated UUIDv4 X-Request-Id on both authorized/denied HTTP responses, MDC scope cleanup. Backend LEG-143 issue #146 and mobile LEG-139 #161 remain OPEN.

Observed mobile gap: PosApiClient HttpResponse lacks optional headers, PosApiFailure carries kind/status only. Kasa's read-only ping failure shows no sanitized server support identifier. Backend's HTTP correlation ID cannot be used by support staff. Existing ping origin and AppState fences guard stale status; any displayed diagnostic ID MUST obey same origin.
Objective: accept only a strict server-generated-format UUIDv4 response X-Request-Id as diagnostic metadata on server HTTP errors; never trust inbound client IDs, bodies, receipt/merchant/token headers or derive provider identifiers. Preserve all request states (401/403, timeout, unknown financial writes), no retry. On Kasa ping errors show sanitized request code scoped to latest origin; clear it on retry, success, background and A->B->A. Keep success and financial actions unchanged.
Secondary safety: ensure hard deadline timer is not scheduled before synchronous header/token validation outside try-finally (prevent orphan timeout after validation error).
No physical Android/network/prod/provider/PSP/fiscal/staging acceptance. No new dependency, endpoint, financial state or feature flag. Local Jest/TS NOT RUN at START.
Mandatory: exact PR HEAD mobile TypeScript/ESLint/Jest and Source Contracts SUCCESS before SHA-locked squash.

## IN_PROGRESS | first source checkpoint
Modified `PosApiClient.ts`, `CashierConnectivityBanner.tsx`, `cashierReachabilityModel.ts`, `CashierConnectivityBanner.test.tsx`; created `PosApiClientServerDiagnosticId.test.ts`. Strict UUIDv4 support-code transport and origin/GET scoped display added; header parsing fails closed and hard HTTP timer moved after header validation to prevent orphan timers. Documentation/status/plan updated. Local tests NOT RUN; exact-head CI needed. No provider, money or hardware authority.
