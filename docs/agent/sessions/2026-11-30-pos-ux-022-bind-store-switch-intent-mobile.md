# POS-UX-022 | Bind each store-switch callback to its own intent

| Field | Value |
| --- | --- |
| Session ID | 2026-11-30-pos-ux-022-github-connector |
| Repository | kemallaydn/fac-pos-mobile |
| Agent / tool | ChatGPT / GitHub connector |
| State | STARTED |
| Started UTC | 2026-11-30T09:56:21.432Z |
| Last checkpoint UTC | 2026-11-30T09:56:21.432Z |
| Branch | `fix/pos-ux-022-bind-store-switch-intent` |
| Mobile main at start | `4cfee38a5f05ce728adf5bb9b2767dbddb4d22bf` |
| Backend main at start | `952ca9c99d7b0dae546d489c5cece2ad83a05ad5` |
| Open PRs at start | mobile 0; backend 0 |
| Issue | #241; refs #90 / #157 / #160 |
| Previous session | `2026-11-30-pos-ux-021-guard-store-selection-mobile.md` |

## START

Verified from main source: `PosSessionPanel.confirmStoreSwitch()` reads the *latest* `pendingStoreSwitchRef.current` instead of matching the intent captured by the rendered confirm control. A previously-rendered B confirm closure can thus accept a newer C intent and discard the local identity-only basket; similarly, stale cancel can dismiss newer intent. Existing regression tests protect expired session, emptied basket and duplicate press, not replacement intent identity.

Implement a narrow source-only, React callback intent-binding guard in `src/features/session/PosSessionPanel.tsx` and Jest coverage in `__tests__/PosStoreBasketSwitchConfirmation.test.tsx`, with status/docs note. Keep verified session authorization, basket reset for **genuine** scope changes, undo, disabled payment, financial and terminal safety unchanged.

Local repository/runner not mounted in this connector session: local Jest/TS/ESLint **NOT RUN**. Exact new HEAD GitHub JS/Jest and source-contract CI required before merge. No real Android/physical scanner/TalkBack/%200 font/device/staging/provider evidence; all remain **NOT RUN**. Next: update source and tests, open PR, verify both required checks on exact head. Do not close legacy acceptance issues.

## DURING | 2026-11-30T09:57:05.126Z | IN_PROGRESS

- Branch code commit `e4f4de9b9e63b0a12ec5ae3eef89129c626c07cb`: cancel/confirm guard exact active intent object and bind each React onPress to its rendered pending intent. Existing session/scope guard remains.
- Test commit `4a66fe713ea6a258d599c982dc39df8b3e8ae599`: add C target, verify stale confirm/cancel from B cannot affect C, and canceled B callback cannot affect reopened B; run in both theme variants where applicable.
- Status commit `a459eb858cd9b7609337246de4e1fe76cf8422b4` updated PROJECT_STATUS with source-only scope and pending exact-HEAD CI. Local Node/Jest/TypeScript/ESLint NOT RUN (connector-only environment). Next open PR and verify required GitHub actions.
