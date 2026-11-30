# POS-UX-047 | Origin-scoped password login

Refs: [issue #293](https://github.com/kemallaydn/fac-pos-mobile/issues/293). Earlier session lifecycle safety and source-only #292 Settings ping checks remain independent.

## Evidence and threat boundary

On main 9c9e850255a053b4a1d24bdecdd5c17833ca0fdf, `PosSessionPanel.signIn` incremented generation on submit, logout and unmount but did not tie asynchronous `passwordLogin`/`context` results to `baseUrl` changes or external session replacement. A late valid JWT from old origin A could have been promoted by `onAuthenticated` after the app switched to origin B, because generation stayed equal. This is a source-level risk, not a known exploited incident.

## Current-source protections

- A unique `LoginScope` reference belongs to exactly the rendered `baseUrl` and `session` object; A->B->A is still a new scope, even if the URL text repeats. External scope changes invalidate pending generation and reset in-flight login UI; new current login does not wait for an old request.
- Old native submit closures are denied if the component has unmounted, the origin/session scope differs, the session is already authenticated, credentials were edited, or the request is in flight. No prior password can be sent by a retained callback after user edits it.
- After a successful old password response, the flow checks the current scope **before** requesting `/api/v1/auth/context`. If stale, it attempts best-effort `logout` with the **original client's origin** and discards the issued JWT. If scope changes during context GET, it similarly revokes and never calls `onAuthenticated`.
- On normal, current login the existing user/context identity match, token expiry verification and server-authorized store selection are unchanged. Old success/failure/finally cannot publish to the new origin or release the next login's in-flight fence.
- The preexisting local-first manual signout path is deliberately not changed. Pending remote logout warnings can remain until the local signout settles.

## Evidence gates and exclusions

`__tests__/PosLoginOriginScope.test.tsx`: light/dark delayed password-login token across origin switch, delayed context across A->B->A, stale failure vs a new current pending login, stale password submit, late response after unmount. No token/password values are logged or stored.

Before merge: exact-current-HEAD JavaScript workflow TypeScript, ESLint, Jest and HTTPS isolated contract plus source contracts all must finish **SUCCESS**, PR clean/mergeable, expected SHA squash. Full Android device, external keyboard and physical scanner timing, TalkBack, 200% font, authorized staging/provider and payment safety NOT RUN. No new endpoints, backend/PSP/tax/stock/price/native SDK or financial permissions are introduced.