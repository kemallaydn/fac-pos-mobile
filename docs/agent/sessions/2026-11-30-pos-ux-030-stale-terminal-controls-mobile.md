# POS-UX-030 | Reject stale terminal load and selection callbacks

START 2026-11-30T10:31:54.314Z. Repo kemallaydn/fac-pos-mobile; baseline mobile main `882d2bd58aacfc5cf33c076455edf535989ccdfd`, backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`. Issue #257, branch `fix/pos-ux-030-stale-terminal-controls`. #254 post-merge main JS+contracts SUCCESS. Concurrent separate PR #256 in CI queue.

Observed CatalogPanel: loadTerminals and chooseTerminal closures validate captured session/store, not latest live scope before mutating onClear/local terminal selection. Add synchronous live scope check at both entry points; tests for stale native callbacks after token/store/origin change; preserve read-only terminal eligibility and explicit basket safety. Both exact-head GitHub CI required. Physical Android/scanner/TalkBack/200% font/staging/provider NOT RUN; no payment activation.

## DURING 2026-11-30T10:32:32.641Z
- Source `54aaf23631624899d922b74058cbc7a23b2382eb`, TS narrowing followup `ae4693c71bf15051fa618b30860f5f34125c1c8f`: scope guard checks latest rendered session/URL/merchant/store before load or selection, preserving existing lines/busy guards.
- Tests `370d388a5da4ab9d3694393889ef6cc267ee5918`: light/dark stale load after new session/origin, current valid load uses new token, stale previous terminal-choice no basket clear.
- PROJECT_STATUS `c78ba9083f64150957573fcad744f685535006df`. Local Node/Jest/TS/ESLint and physical device tests NOT RUN. Exact-head GitHub CI mandatory.
