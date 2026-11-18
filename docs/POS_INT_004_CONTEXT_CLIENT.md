# POS-INT-004: Typed authenticated merchant/store context client

## Source of truth and scope
Backend [PR #34](https://github.com/kemallaydn/fac-pos-backend/pull/34) merged read-only `GET /api/v1/auth/context` (backend main code SHA `5cae46231cc9e4e5cc60f2ef33bb961bc3a94e7f`).
Exact feature CI [#44328974282](https://github.com/kemallaydn/fac-pos-backend/actions/runs/44328974282) passed 267/267 Java25/PostgreSQL16 tests. The endpoint is protected by identity-login's verified principal, checks active POS user and active role/merchant/store assignments. It is a **selection catalog**, not terminal permission.

## Mobile implementation
- Extend `src/infrastructure/http/PosApiClient.ts` with `context(accessToken)`.
- URL is already HTTPS-only (except deliberately enabled loopback development, never enabled by this method); method is GET-only, blocks redirects and automatic retries.
- Explicit caller-supplied valid bearer is required. No bearer is persisted, acquired, inferred from arbitrary headers or logged.
- Decoding rejects: malformed UUID, invalid role, non-string or blank/oversized name/code, undeclared fields, duplicate merchant/store ID, missing or extra response fields.
- 401/403 remain independent failure codes; no fabricated successful merchant or authorized terminal state.
- Empty merchant arrays are valid when user has no authorized active membership. The mobile app does **not** yet call this method from the UI, because real login/session and server provisioning remain closed.

## Validation
- Node source tests `tests/pos-context-client.test.mjs` use synthetic DTOs and a fake transport only.
- CI needs to pass `npm ci`, TypeScript `tsc --noEmit`, ESLint, Jest, and source tests on existing Mac runner.
- Full mobile-device-to-backend authenticated staging E2E, physical POS SDK, session lifecycle, Android/iOS build and financial integration remain NOT VERIFIED.

## Future work
Provide operator-approved identity-login/login session contract, secure token lifecycle, merchant/store picker using this method, terminal attestation selection and fiscal/financial flows with separate certified guards.
