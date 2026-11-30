# POS-UX-028 | Reject stale direct logout events

START 2026-11-30T10:26:03.277Z. Repo `kemallaydn/fac-pos-mobile`, mobile main `b8d8205a1921525a04c8addedbce77d07dc1ef21`, backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`. Issue #253, branch `fix/pos-ux-028-stale-direct-logout`. Prior #252 merge-main contracts SUCCESS; JavaScript running at start. No other mobile PRs.

Source risk: `PosSessionPanel.requestManualLogout` no scope comparison on stale handler, and `signOut` can call host local logout based on closure's prior session. Add latest-render scope and current session validity checks, with Jest stale callback and normal valid logout regression. Do not alter remote revoke or payments. CI exact-head gate, no local tests; Android/scanner/TalkBack/200% font/staging/provider NOT RUN.
