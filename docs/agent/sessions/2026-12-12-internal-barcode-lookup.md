# LEG-009 | Tam barkodla dahili ürün sorgulama

## STARTED 2026-12-12T12:26:43Z

Codex via GitHub. Refs #77, #79 and #327. Branch feat/internal-barcode-lookup-20261212 from verified mobile main df21108528fb34e8e67e92e0fa4547bb6889e222. Backend main 6c2f14a672abc85bf05e0f91b1225102ac9c6295. Mobile CI [[48971753563,"POS Mobile Android debug build","success"],[48971753713,"POS Mobile JavaScript baseline verification","success"],[48971753479,"POS Mobile source contracts","success"]]. Backend Verify 48970822494 SUCCESS. No existing checkout or user edits. Open mobile PRs at start: none. No open backend PRs at baseline. Resumed from #403 and #401.

Offer an explicit exact-barcode mode in the cashier identity search dialog using the existing terminal-scoped INTERNAL lookup client. Preserve leading zeros and leave the search/checkout routes independent. Frozen mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718 src/screens/PriceLookup/index.js and src/modal-components/ProductSearchModal/index.js use manual/Enter barcode reads and product search. Only the identity read is in scope. No price, sale, payment, stock, provider, rollout or device authorization changes. First inspect and test src/features/catalog/InternalTerminalSearchPanel.tsx, __tests__/InternalTerminalSearchPanel.test.tsx. Full app tests require CI. Hardware and authenticated staging remain separate.

## IN_PROGRESS 2026-12-12T12:29:24Z

Start commit 63e3742a553cb124b3afc271532307fd376d808d. Add an explicit exact barcode mode to the internal product search dialog. The existing scoped lookup preserves single-character codes and leading zeros. Switch, edit and scope changes revoke prior results. A same-render scanner edit and Enter can submit once. Distinguish absence, access denial, disabled route and malformed results. No basket action or fallback. Files: src/features/catalog/InternalTerminalSearchPanel.tsx, __tests__/InternalTerminalSearchPanel.test.tsx.

## PAUSED_CI

Node 24 --experimental-strip-types --test tests/pos-internal*.test.mjs passed 14/14 synthetic client checks. Four Jest cases added for the panel including both themes, late reads and terminal changes. No local full app, staging, hardware or provider run. Review the GitHub PR head and both required JS and source workflows before squash. Verify post-merge main and record final evidence on PR. Broader acceptance remains open.
