# POS-UX-028 | Reject stale direct logout events

START 2026-11-30T10:26:03.277Z. Repo `kemallaydn/fac-pos-mobile`, mobile main `b8d8205a1921525a04c8addedbce77d07dc1ef21`, backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`. Issue #253, branch `fix/pos-ux-028-stale-direct-logout`. Prior #252 merge-main contracts SUCCESS; JavaScript running at start. No other mobile PRs.

Source risk: `PosSessionPanel.requestManualLogout` no scope comparison on stale handler, and `signOut` can call host local logout based on closure's prior session. Add latest-render scope and current session validity checks, with Jest stale callback and normal valid logout regression. Do not alter remote revoke or payments. CI exact-head gate, no local tests; Android/scanner/TalkBack/200% font/staging/provider NOT RUN.

## DURING 2026-11-30T10:26:33.311Z
- Source `a302a49eff2d7b701292f2fa4ff667a8eea66937`: latest render session/store/base URL verified at direct logout entry and signOut boundary. Existing local-first remote logout and one-flight behavior unchanged.
- Tests `90132c5519f691e8e52c54a263205801ae1a8fed`: light/dark stale direct logout when session replaced, stale store and backend origin. Latest current session can still logout immediately.
- PROJECT_STATUS `d36dce2920e6a4de6fd66ece701b1c0c2fc8ed5e`. Local Jest/TS/ESLint NOT RUN; GitHub exact-head CI required. Physical Android/scanner/TalkBack/%200 font/staging provider NOT RUN.
