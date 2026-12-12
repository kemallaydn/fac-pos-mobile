# LEG-009 | Fiyat Gör ekranında ürün arama ve yeni barkoda geçiş

## STARTED 2026-12-12T12:34:45Z

Codex via GitHub. Refs #174, #77 and #327. Branch feat/price-lookup-internal-browser-20261212 from verified mobile main 82c5f46dbf4f97dbf30dfea562e7399539f58ff7. Backend main 6c2f14a672abc85bf05e0f91b1225102ac9c6295. Mobile CI [[48974650201,"POS Mobile source contracts","queued"],[48974650216,"POS Mobile JavaScript baseline verification","in_progress"]]. Backend Verify 48970822494 SUCCESS. No existing checkout or user edits. Open mobile PRs at start: #406 f0a2e6a51739c32c20a58cb8d1ef2dde05de28c6 [[48974777272,"POS Mobile source contracts","queued"],[48974777295,"POS Mobile JavaScript baseline verification","queued"]], #405 4d03aedf91e3eabcd8e7407c0415cfcef4a3eb0a [[48974516846,"POS Mobile source contracts","success"],[48974516798,"POS Mobile JavaScript baseline verification","failure"]]. No open backend PRs at baseline. Resumed from #403 and #401.

Expose the independent, voluntary internal catalog dialog and reset the current manual barcode in Fiyat Gör, bound to the current eligible terminal. No automatic reads, result transfer or price authority. Frozen mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718 src/screens/PriceLookup/index.js clears prior lookups and focuses the input; ProductSearchModal/index.js uses a manual product query. The modern voluntary dialog is identity only. No price, sale, payment, stock, provider, rollout or device authorization changes. First inspect and test src/features/price-lookup/PriceLookupPanel.tsx, __tests__/PriceLookupPanel.test.tsx. Full app tests require CI. Hardware and authenticated staging remain separate.

## IN_PROGRESS 2026-12-12T12:36:25Z

Start commit 2d8982fcc4d5df5baabde7d84aff78e2363fb471. Fiyat Gör now offers the same manual internal product dialog as Kasa after an eligible terminal is selected and the existing input is clear. Search by name, SKU or exact barcode. The next-scan action clears the manual result and refocuses without starting a request. No result transfer or automatic route switching. Keep amounts unavailable. Files: src/features/price-lookup/PriceLookupPanel.tsx, __tests__/PriceLookupPanel.test.tsx.

## PAUSED_CI

Local Node 24 synthetic internal client checks passed 14/14. Added three integration tests for light/dark dialog usage, terminal gates, sign-out and reset during or after reads. No local full app, staging, hardware or provider run. Review the GitHub PR head and both required JS and source workflows before squash. Verify post-merge main and record final evidence on PR. Broader acceptance remains open.
