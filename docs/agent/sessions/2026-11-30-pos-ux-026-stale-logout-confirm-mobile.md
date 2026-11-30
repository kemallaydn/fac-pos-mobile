# POS-UX-026 | Ignore stale logout confirmations

State STARTED 2026-11-30T10:12:42.141Z; GitHub connector; issue #249, branch `fix/pos-ux-026-stale-logout-confirm`; mobile main `31df65bd7414722238bd554d8a6d7fc0deaa09c0`, backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`. Open mobile PRs 0 at start. Previous #248 main JavaScript SUCCESS; Source Contracts in progress on initial inspection.

Source-confirmed defect: boolean `confirmLogout` has no unique request identity. Old native confirm/cancel handler can act on later reopened dialog for same basket. Keep local token/basket discard before remote revoke, immediate empty-basket logout, one-flight guard and server scope rules. Add synchronous identity and live session/basket guard; Jest tests. No local runner; GitHub CI exact head mandatory. Physical Android, scanner, TalkBack, %200 font, staging, provider NOT RUN. No payment enablement.

## DURING 2026-11-30T10:13:15.003Z
- Source `f33e2a5906472d73665e52f06bdec2a9608b6562`: per-dialog logout intent, synchronous unique ref guard, cleanup on cancel, signOut, unmount, session/store/basket change. Immediate no-basket logout preserved.
- Tests `f6a4af1a387fc2e3545623a4995d04fe72e12bc9`: light/dark canceled/reopened prior press protection; old session/store confirm no-op. Existing local-first remote revoke and duplicate tests retained.
- PROJECT_STATUS commit `5c17f3f0f627753d1557642db4f3dea995846b24`; exact-head CI required, no local Node/Android tests run. Physical scanner/TalkBack/200% font/provider NOT RUN.
