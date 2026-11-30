# POS-UX-049 | Login input callbacks scoped to the exact origin and current password entry

## START (2026-11-30T13:55:55.453Z)
- Repo `kemallaydn/fac-pos-mobile`; branch `fix/pos-ux-049-login-input-scope` from verified mobile main `d2efd43c18e3cf7c81cbd79c07ad8e72c9ebfa0a`. Backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`; both repos had 0 open PRs at START.
- Latest main JavaScript [#46428234844](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46428234844) SUCCESS and Source Contracts [#46428234973](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46428234973) SUCCESS on exact main SHA. Prior PR #296 merged with 523/523 Jest (67 suites).
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/297. Source finding: `PosSessionPanel.tsx` login input `onChangeText={setEmail}` / `onChangeText={setPassword}` are unguarded; old native events may write into new origin/session form. `latestCredentials.current` is refreshed on render only, so same-batch edit+old submit can send earlier credentials. No claimed observed production incident.
- Goal: same-scope input and synchronous credential-ref guard, explicit password scoped to current origin; preserve existing successful login, original-origin JWT revoke, cancellation, and local-first logout. No backend, native SDK, PSP, money, tax/stock/price, provider or authorization changes.
- Planned files: `src/features/session/PosSessionPanel.tsx`, `__tests__/PosLoginOriginScope.test.tsx`, `docs/design/POS_UX_049_LOGIN_INPUT_SCOPE.md`, `PROJECT_STATUS.md`, this session.
- No local checkout/test access verified. Source CI required. Real Android/keyboard/scanner/TalkBack/200% font/staging/provider NOT RUN.

## NEXT
- Implement precise guard and extend existing source login Jest with A→B→A, stale inputs, same-batch edit/submit, current login preservation.
- PR, exact-head JS and Source Contracts SUCCESS mandatory before squash merge; independently inspect main CI after merge.
## CHECKPOINT (2026-11-30T13:57:19.063Z) | IN_PROGRESS
- Production UI source `src/features/session/PosSessionPanel.tsx` commit `22fae201216eeb97169161cda9694c91a01538c1`: guard both TextInput handlers with current scope/mount/login status, sync latest credentials, require current-scope password before sign-in.
- Existing Jest suite `__tests__/PosLoginOriginScope.test.tsx` extended in commit `55a05e778a401bbadba9cca30f6bd5580c788bf8`: 8 new test cases across light/dark origin switch, A-B-A, same-batch email/password changes, different cashier, pending login and unmount.
- Design `docs/design/POS_UX_049_LOGIN_INPUT_SCOPE.md` commit `3a4df173fa728f757ca3071754793e3264e20dd6`; status updated `c7f784e65ab4c6b6be95dc9409fda385205430ab`.
- Local checkout / local TS/ESLint/Jest NOT RUN; exact-head CI pending. Real Android/scanner/TalkBack/200% font/staging/provider/hardware NOT RUN. No financial or native backend permission granted.
- NEXT: open PR and inspect both exact-head JS and Source Contracts, repair failures; merge only both SUCCESS and conflict-free, then independently verify main push.