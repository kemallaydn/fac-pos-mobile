# POS-UX-026 | Ignore stale logout confirmations

State STARTED 2026-11-30T10:12:42.141Z; GitHub connector; issue #249, branch `fix/pos-ux-026-stale-logout-confirm`; mobile main `31df65bd7414722238bd554d8a6d7fc0deaa09c0`, backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`. Open mobile PRs 0 at start. Previous #248 main JavaScript SUCCESS; Source Contracts in progress on initial inspection.

Source-confirmed defect: boolean `confirmLogout` has no unique request identity. Old native confirm/cancel handler can act on later reopened dialog for same basket. Keep local token/basket discard before remote revoke, immediate empty-basket logout, one-flight guard and server scope rules. Add synchronous identity and live session/basket guard; Jest tests. No local runner; GitHub CI exact head mandatory. Physical Android, scanner, TalkBack, %200 font, staging, provider NOT RUN. No payment enablement.
