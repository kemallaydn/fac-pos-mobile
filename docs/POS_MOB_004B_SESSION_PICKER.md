# POS-MOB-004B: In-memory password login and scoped store picker

Dependencies: Backend PR #36 (staging-only default/production-OFF password sign-in and verified logout); existing backend PR #34 read-only merchant/store context.

App UI displays a pre-provisioned email/password form in Başlangıç. The operator supplies an HTTPS origin manually in Ayarlar (not persisted). The form makes an explicit POST /api/v1/auth/password-login, then GET /api/v1/auth/context using the returned short-lived bearer.
Only after exact server identityId/pos userId match is a volatile login snapshot admitted to the UI. Scope and token never go to AsyncStorage, Redux persistence, log or analytics. No refresh token is issued to the client. Password input is cleared after request.
Store rows are generated only from server-scoped ACTIVE merchant/store assignments. Selecting a row is a LOCAL UI choice; the app has no terminal activation, sale, payment, cash register, fiscal or provider method.
Logout clears local token and selected store immediately, then invokes authenticated POST /api/v1/auth/logout to revoke the server session. If network logout fails, the UI states server revocation is unconfirmed. Token is not retained or retried silently.
Changing HTTPS backend origin is blocked while a session is active, preventing access tokens from being sent to a new host.
Late sign-in response after unmount is ignored and any newly issued token is revoked best-effort. A failed context lookup also attempts immediate session revocation.

Tests: typed POST login/logout transport; 401/403/503 distinct; reject any refresh/session/identity additions in DTO; deny store selection outside returned scope; reject expired or mismatched identity; Jest smoke validates disabled login until host supplied.
Exact mobile Mac CI and backend PR #36 CI must pass separately. No native APK, physical terminal, payment, production session provisioning or real end-to-end staging login was performed.
Next: server gateway credential-attack throttling, operator provisioning, independent security review, physical POS authentication flow / hardware verification, and signed device attestation before SALE.
