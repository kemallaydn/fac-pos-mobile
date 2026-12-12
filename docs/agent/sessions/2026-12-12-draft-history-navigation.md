# LEG-028 | Kayıtlı taslaklarda önceki sayfaya dönüş

## STARTED 2026-12-12T12:30:51Z

Codex via GitHub. Refs #92 and #327. Branch feat/draft-history-navigation-20261212 from verified mobile main df21108528fb34e8e67e92e0fa4547bb6889e222. Backend main 6c2f14a672abc85bf05e0f91b1225102ac9c6295. Mobile CI [[48971753563,"POS Mobile Android debug build","success"],[48971753713,"POS Mobile JavaScript baseline verification","success"],[48971753479,"POS Mobile source contracts","success"]]. Backend Verify 48970822494 SUCCESS. No existing checkout or user edits. Open mobile PRs at start: #404 4cea0c71dd9b13b754732e04d2692841528d61f4 [[48974360261,"POS Mobile source contracts","queued"],[48974360197,"POS Mobile JavaScript baseline verification","in_progress"]]. No open backend PRs at baseline. Resumed from #403 and #401.

Return from older drafts to newer pages with a fresh scoped GET using the previously visited cursor. Preserve restore and delete confirmations only for the currently verified page. Frozen mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718 src/screens/SalesMain/Small/SalesMainHeader.js exposes a basket entry and count. Cursor history is an independent modern identity-draft workflow. No price, sale, payment, stock, provider, rollout or device authorization changes. First inspect and test src/features/catalog/OwnDraftHistoryPanel.tsx, __tests__/OwnDraftHistoryPanel.test.tsx. Full app tests require CI. Hardware and authenticated staging remain separate.

## IN_PROGRESS 2026-12-12T12:33:21Z

Start commit ef472f5c6dc91c76433d8fa6859ffcdf666b3c65. Add Daha yeni taslaklar to revisit earlier pages using the original timestamp and UUID cursor with a fresh authorized GET. Keep only cursor pairs. Clear pending confirmations on navigation, retire stale actions, and reset after a revoked session, failed read or deletion. An empty last page keeps the way back. Files: src/features/catalog/OwnDraftHistoryPanel.tsx, __tests__/OwnDraftHistoryPanel.test.tsx.

## PAUSED_CI

Node 24 --experimental-strip-types --test tests/pos-own-draft-history-client.test.mjs passed 8/8, including microseconds and UUID ordering. Two UI tests cover page 3 → 2 → 1, rapid taps, fresh rows, empty last page, denied read and obsolete confirmations. No local full app, staging, hardware or provider run. Review the GitHub PR head and both required JS and source workflows before squash. Verify post-merge main and record final evidence on PR. Broader acceptance remains open.
