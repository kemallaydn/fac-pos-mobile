# LEG-046 / #101 (related #100) | Cash change preview

STARTED, 2026-12-10 UTC. ChatGPT GitHub editor; no local checkout. Mobile main 99f4bc128756dbb970031649f115b2af1e83f6db; backend main 43bc3812dcafbd66883e06125f29cbe39dc3596a, #270 merged after full CI #48549549032 SUCCESS, main CI #48550935573 IN_PROGRESS. Both repos had no open PRs at start.

Frozen Payment/utils.js:444–472 and 1184–1204: cumulative paid vs due; excess creates separate change entry type 4. Implement only pure cash entry preview based on already confirmed amounts and exact currency; do not overfund existing split ledger, accept new tender during UNKNOWN/IN_FLIGHT or record a change transaction. No quote, cash policy or payment authority. Local tests NOT RUN; full exact-head CI required. #101/#100 remain open.

PAUSED_CI: src/domain/sales/cashChangePreview.ts and tests/financial-flow-domain.test.mjs committed; three regression tests authored. Status updated. No ledger mutation or UI binding; real approved cash policy, quote and durable cash/change recording remain missing. Open PR; verify both exact-head CI checks before squash merge. No local tests.
