# LEG-021 | Toplu barkod eklemede ürün bazında adet önizlemesi

## STARTED 2026-12-12T12:28:53Z

Codex via GitHub. Refs #85 and #88. Branch feat/batch-quantity-preview-20261212 from verified mobile main df21108528fb34e8e67e92e0fa4547bb6889e222. Backend main 6c2f14a672abc85bf05e0f91b1225102ac9c6295. Mobile CI [[48971753563,"POS Mobile Android debug build","success"],[48971753713,"POS Mobile JavaScript baseline verification","success"],[48971753479,"POS Mobile source contracts","success"]]. Backend Verify 48970822494 SUCCESS. No existing checkout or user edits. Open mobile PRs at start: none. No open backend PRs at baseline. Resumed from #403 and #401.

Show each affected barcode and its current, added and resulting quantities before one revalidated batch confirmation. Preserve repeated scans and leading zeroes. Frozen mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718 src/screens/SalesMain/BasketItems.js compares productInfo.barcode for repeats. This is a proposed preview for the current unpriced draft. No price, sale, payment, stock, provider, rollout or device authorization changes. First inspect and test src/features/catalog/BulkBarcodePanel.tsx, __tests__/BulkBarcodePanel.test.tsx, src/features/catalog/barcodeBatchModel.ts. Full app tests require CI. Hardware and authenticated staging remain separate.

## IN_PROGRESS 2026-12-12T12:30:49Z

Start commit 4dd912a67db15a3b4c841bd2c07af3fb68b4b7ed. Preview one line per scanned barcode in first-scan order, showing prior quantity, added scans and resulting quantity. Exclude all occurrences from the input without changing existing basket lines. Require renewed verification after correction and preserve the atomic confirmation and server recheck. Files: src/features/catalog/BulkBarcodePanel.tsx, __tests__/BulkBarcodePanel.test.tsx, src/features/catalog/barcodeBatchModel.ts, tests/barcode-batch-model.test.mjs.

## PAUSED_CI

Node 24 --experimental-strip-types --test tests/barcode-batch-model.test.mjs passed 8/8 including distinct leading-zero aliases, stripped extra fields and the quantity cap. Added three panel tests for both themes, stale approvals and removing the final barcode. No local full app, staging, hardware or provider run. Review the GitHub PR head and both required JS and source workflows before squash. Verify post-merge main and record final evidence on PR. Broader acceptance remains open.

## PAUSED_CI 2026-12-12T12:34:43Z

Run 48974516798 passed type checks, lint and 1,942 existing tests. Three new cases failed on teardown because the preceding native AppState mock no longer supplied a removable subscription. Supply and restore it per case. No production changes. Recheck both workflows on the new head before squash.
