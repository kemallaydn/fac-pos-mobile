# POS-UX-052 | Expired PriceLookup native-event authorization

## STARTED 2026-12-01
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/307; source-only child of open #177 and LEG-010 #78.
- GitHub-connected agent, no local checkout/uncommitted workspace inspected. Branch `fix/pos-ux-052-expired-price-lookup-events` from verified mobile main `8934383a39b4fd9c10f445b20aa485a5ef29d51b`; backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`; backend has zero open PR.
- Concurrent mobile PR #306 (12 terminal-list 401/403/TIMEOUT client-mock regressions), head `4293173302c883c30301be6cd94f6509fffee8d4`, OPEN. JS run #46513270607 previously FAILURE and Source Contracts #46513270443 CANCELLED; both requeued as attempt 2 at start, no green results yet. Post-#305 main JS #46512874894 also requeued attempt 2. Source contracts on main #46512874880 SUCCESS.
- Risk: PriceLookup's refocus and terminal-selection/barcode native handlers check scope epoch but not current wall-clock session expiry, unlike read-only HTTP `lookup`. A retained onPress could refocus after JWT expiration before rerender.
- Bounded scope: runtime `sessionHasValidScope(session)` on PriceLookup focus/render/choice/input; no new HTTP method; preserve original authorized same-batch selection+barcode and scanner Enter behavior. Light/dark React tests mock clock near expiry and call retained handlers without rerender, then rerender.
- No backend, payment, PSP, pricing/stock/VAT, terminal SDK, fiscal, offline journal, release flag changes. Physical Android/scanner/TalkBack/200%-font/staging/provider NOT RUN.
- Local TS/ESLint/Jest NOT RUN; exact current PR head JS + Source Contracts both completed SUCCESS required for SHA-locked squash. Source scope only; #177 and #78 remain OPEN.

## NEXT
1. Commit smallest PriceLookup event guards and independent regression tests.
2. Update PROJECT_STATUS and unique session checkpoints, open PR separate from #306.
3. Verify exact current head CI; do not merge if runner jobs are queued/failed.
