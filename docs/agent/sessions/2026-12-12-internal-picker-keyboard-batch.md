# LEG-014 #80 | Batched local keyboard navigation

## STARTED

2026-12-12 UTC; connected GitHub editor. Main 7dafc4992685756547e5fbc18514ab4d6f986bd5, JS/source CI 48975663274/48975663241 SUCCESS. Backend main 6c2f14a672abc85bf05e0f91b1225102ac9c6295 Verify 48970822494 SUCCESS. Independent #409 and backend #291 have their own CI pending. No local checkout. Frozen legacy AutoCompleteModal/index.js at 6e58d67e28e2383cfb5152a43b7ae5d874d92718 filters options and selects an ID; physical keyboard behavior is proposed modern UX, not a legacy hardware claim. Current picker uses render-state focus for every arrow and Enter, so a batch can lose moves or preview the previously highlighted row after Esc. Keep an exact generation-bound live focus, allow repeated same-generation arrows and prevent stale result/filter actions. No network, basket, price, stock, device/provider or financial authority. Add Jest, append status away from #409 top hunk, exact-head JS and source CI required. Physical keyboard/TalkBack, staging remain NOT RUN.

## PAUSED_CI

Generation-owned live focus now advances each keyboard event before React commit; Escape immediately retires cursor, filter/result replacement clears focus, and Enter previews the actual current row. Three Jest regressions authored (two themes and touch+keyboard batch). No local full JS, device or staging test. Exact-head JS and Source Contracts required, with final results recorded in PR discussion. LEG-014 remains open for broader acceptance.
