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


## IN_PROGRESS checkpoint 2026-12-01
- Implemented four live expiry guard sites in `src/features/price-lookup/PriceLookupPanel.tsx`: commit `0ec29aeb6aea42230b8cb7811f128c0da647a357`.
- Added two light/dark clock-controlled regression cases to `__tests__/Leg010PriceLookupRefocus.test.tsx`: commit `7f31886b301cff5648261e57098f4c2aa8f3d90b`. Tests still NOT RUN.
- Wrote design note `docs/design/POS_UX_052_PRICELOOKUP_EXPIRY_FENCE.md` commit `f5c532b2275b3c615d377c8e22fc5f247ae8bdf0`; appended PROJECT_STATUS commit `f3443e4c70c048a1ea0e35dacff93c5299f492a9`.
- Concurrent PR #306 still OPEN with exact-head JS + Source Contracts rerun attempts #46513270607 / #46513270443 QUEUED; main JS rerun #46512874894 QUEUED. This branch is independent but must not merge without its own green CI.
- No backend, payment, SDK, provider, fiscal, pricing/stock/VAT change, physical Android/scanner/TalkBack/staging tests NOT RUN.
- NEXT: open independent PR, inspect exact head checks. If CI fails, repair on this branch; otherwise SHA-locked squash only after green.

## CI REPAIR checkpoint (2026-12-01)
- User restored runner disk availability; #306 exact-head JS #46513270607 attempt 3 PASSED (557/557 Jest, 67/67 suites) and Source Contracts #46513270443 PASS; squash-merged to main `436440f0f18ae3ee69f63774230753bc1c6794ea`. Main push JS #46630987805 and Source Contracts #46630987972 both SUCCESS.
- #308 original exact head `09808e894db673f8e475620524aedb8c5afb6aad` JS #46629777078 attempt 2 reached Jest, TS/ESLint PASS, but 545/547 Jest PASS, 2 light/dark tests FAILED because ReactTestRenderer finds two elements with `testID=price-lookup-locked` rather than exactly one; the expected business behavior is nonzero locked nodes. Original Source Contracts #46629777070 SUCCESS.
- Test-only repaired strict count to nonempty lock presence in `__tests__/Leg010PriceLookupRefocus.test.tsx` commit `1814c7794b25e2fe38d42a41f709d5f87ac9388d`. Production guard unchanged. New exact-head JS and Source Contracts required before any merge. No physical Android/scanner/TalkBack/provider/staging acceptance and no backend/financial SDK change.
- NEXT: Inspect newly triggered exact-head CI, fix any remaining regression, ensure branch clean vs latest main and both checks SUCCESS, then expected-SHA squash. Issue #309 disk blocker can close only after both PRs and main CI verified.
