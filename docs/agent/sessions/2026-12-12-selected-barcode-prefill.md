# LEG-013 | Ürün listesinden seçilen barkodu tam aramaya aktar

## STARTED 2026-12-12T12:37:14Z

Codex via GitHub. Refs #79, #82 and #327. Branch feat/selected-barcode-prefill-20261212 from verified mobile main 82c5f46dbf4f97dbf30dfea562e7399539f58ff7. Backend main 6c2f14a672abc85bf05e0f91b1225102ac9c6295. Mobile CI [[48974650216,"POS Mobile JavaScript baseline verification","success"],[48974650201,"POS Mobile source contracts","success"]]. Backend Verify 48970822494 SUCCESS. No existing checkout or user edits. Open mobile PRs at start: #407 b9a2dde025dc6bee170197fa67fc3df06f60134e [[48975024930,"POS Mobile source contracts","queued"],[48975024985,"POS Mobile JavaScript baseline verification","queued"]], #406 f0a2e6a51739c32c20a58cb8d1ef2dde05de28c6 [[48974777295,"POS Mobile JavaScript baseline verification","success"],[48974777272,"POS Mobile source contracts","in_progress"]], #405 9135999bc02564357af131e946cbe16a6164182b [[48974852875,"POS Mobile source contracts","queued"],[48974852843,"POS Mobile JavaScript baseline verification","queued"]]. No open backend PRs at baseline. Resumed from #403 and #401.

Let operators pick an exact displayed alias in the verified internal search results without retyping. Prefill a separate barcode search, keep leading zeros, leave network and cart untouched until an explicit read. Frozen mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718 src/modal-components/ProductSearchModal/index.js returns the chosen stockBarcode, while src/screens/SalesMain/Small/ProductItems.js uses barcode identity. Never infer a sellable product from this selection. No price, sale, payment, stock, provider, rollout or device authorization changes. First inspect and test src/features/catalog/InternalTerminalSearchPanel.tsx, src/features/catalog/InternalCatalogResultPicker.tsx, __tests__/InternalTerminalSearchPanel.test.tsx. Full app tests require CI. Hardware and authenticated staging remain separate.

## IN_PROGRESS 2026-12-12T12:38:54Z

Start commit 8359a686702777ae43b449f41540475da8a49f4a. Allow one of the selected product’s displayed barcodes to populate the exact lookup field. Preserve the chosen string, including leading zeros. No GET until the next explicit submit. Reject stale aliases after switching products, editing the filter, loading another page or revoking terminal scope. Files: src/features/catalog/InternalTerminalSearchPanel.tsx, src/features/catalog/InternalCatalogResultPicker.tsx, __tests__/InternalTerminalSearchPanel.test.tsx.

## PAUSED_CI

Node 24 selected local contract and model suites passed 30/30, including 14 internal lookup and search tests. Added three panel cases for both themes, the 21st barcode, repeated taps, A/B/A selections and terminal changes. No local full app, staging, hardware or provider run. Review the GitHub PR head and both required JS and source workflows before squash. Verify post-merge main and record final evidence on PR. Broader acceptance remains open.
