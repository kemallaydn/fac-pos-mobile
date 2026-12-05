# FAC POS Mobile | Withdraw misrouted ERP source direction
Date 2026-12-05 UTC | State PAUSED_CI | GitHub connector
Mobile main d39ecaa2237d8aa92550a54e3e55f35bd533886f. Backend rollback PR #235 merged at 2925cef9ffad0020d8519e0bdc887686df406580; residual B3 code cleanup PR #236 queued CI.
User clarified ERP continuation came from WRONG CHAT; remove misleading EXTERNAL/HYBRID product direction from mobile live docs. No changes to mobile runtime, network API, checkout, payment or device logic. Preserve internal POS cashier and existing legacy parity.
Local TypeScript/Jest NOT RUN, require exact-head mobile CI successful before merge.

## END / PAUSE checkpoint
- Replaced obsolete mobile multi-source ERP ADR with withdrawal notice, removed accepted direction from AGENTS/AI_HANDOFF, revised ARCHITECTURE and IMPLEMENTATION_PLAN, and prepended accurate PROJECT_STATUS note.
- No runtime code or mobile client changes. Internal POS scope preserved; legacy/historical mentions remain as history, not activation instructions.
- Local JS/Jest NOT RUN; exact-head JavaScript + Source Contracts CI must pass before merge. Backend residual source cleanup #236 is separate.
