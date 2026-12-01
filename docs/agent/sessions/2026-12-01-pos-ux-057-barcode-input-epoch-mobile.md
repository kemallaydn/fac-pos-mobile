# POS-UX-057 | Per-barcode native Enter/search intent epoch

## STARTED 2026-12-01T12:58:28.964Z

- Repo: `kemallaydn/fac-pos-mobile`. GitHub-connected assistant, isolated branch `fix/pos-ux-057-barcode-input-epoch` from verified mobile main `edb8a32502ba19c75c7f383d4bed278f46f07620`.
- Partner backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5` verified identical; backend open PRs: none. Mobile open PRs: none after exact-head, two-check SUCCESS squash of #320 to main.
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/321 (new scoped source risk); related parent terminal refactor #177 and LEG-010 scanner #78 remain OPEN.
- Resumed from #320 handoff: conflict reconciled, new-head CI succeeded and merge confirmed. Root AGENTS/AI_HANDOFF/SESSION_STATE/SESSION_PROTOCOL, source and previous #318/#320 checkpoints reviewed.
- Frozen legacy reference `mobile-sales-new@6e58d67e/src/screens/PriceLookup/index.js`: native scanner service for one mode, 500ms raw-key debounce for another; this is OBSERVED, not approved RN hardware scanner behavior.
- Current source gap: `CatalogPanel.lookup` + `PriceLookupPanel.lookup` guard session/store/terminal epochs but can accept a **retained native submit/search callback from earlier barcode input A** after A->B->A in the same selected terminal; the closure still holds A and can start a fresh read. Catalog quick-scan could add an unintended old identity. This is source analysis, not a device incident.
- Intent: unique per-barcode rendered read intent with synchronous invalidation on text edit, native duplicate event protection, retained old input rejection after a committed changed barcode render; preserve current scanner, manual, retry and first-terminal selection input bridge.
- Files expected: a small shared React intent hook, CatalogPanel, PriceLookupPanel, light/dark regression tests for each, a focused architecture/UX note, PROJECT_STATUS and this checkpoint.
- No Java/backend/API, persistence, physical scanner/terminal SDK, PSP/TMS/payment/fiscal, canonical price/stock/VAT/quote, flags, staging or release. Real Android/scanner, TalkBack/200% font, provider staging NOT RUN.
- Local TypeScript, ESLint, Jest NOT RUN; GitHub exact-current-head JS/TS/ESLint/Jest/HTTPS and Source Contracts both completed SUCCESS plus clean SHA-locked squash are required before merge. Strict 4 GiB disk gate stays.
- Existing local checkout/uncommitted state: NOT INSPECTED (GitHub connector branch-only changes); no local files overwritten.

## NEXT
1. Implement per-barcode rendered read-intent fence and regression tests, preserving old callbacks' normal same-batch input behavior.
2. Inspect reviewed diff, update status/docs and commit checkpoint; open issue-linked PR.
3. Verify exact PR HEAD two green workflows and merge only clean; leave #78/#177 OPEN and device/provider acceptance unclaimed.

## CHECKPOINT 2026-12-01T12:59:17.654Z | IN_PROGRESS (source proposed, CI NOT RUN)

- Added `src/features/terminal/useBarcodeReadIntent.ts`: distinct render input vs read intent, synchronous native edit invalidation, A-B-A old callback rejection.
- Modified `src/features/catalog/CatalogPanel.tsx` and `src/features/price-lookup/PriceLookupPanel.tsx`; added light/dark A-B-A regressions in `__tests__/CatalogTerminalPicker.test.tsx` and `__tests__/PriceLookupPanel.test.tsx`.
- Updated `docs/architecture/POS_UX_057_BARCODE_EVENT_EPOCH.md` and `PROJECT_STATUS.md`. Local TS/ESLint/Jest NOT RUN; no actual scanner/provider/payment test.
- NEXT: commit changes, open #321-linked PR and inspect new exact-head JavaScript and Source Contracts runs. Do not merge until both SUCCESS.

## CHECKPOINT 2026-12-01T13:02:04.949Z | JEST FAILURE REPAIRED IN SOURCE, NEW CI REQUIRED

- Initial PR #322 HEAD `3a299f346acbd542187a6817ea51a29b60c9664e`: Source Contracts #46651758929 SUCCESS; JavaScript #46651759457 **FAILED Jest** (TypeScript/ESLint PASS, HTTPS skipped). Exactly 4 new light/dark A-B-A tests failed because a native same-React-batch input B->A ending at original barcode did not cause a React rerender: current freshly mounted Enter also stayed rejected (read-intent changed but handler not rebound).
- Fixed `useBarcodeReadIntent` with a tiny reducer revision in accepted native input events to always publish a fresh handler, including when `setBarcode` would bail out due to equal final value. Existing stale read identity guard unchanged. Source tests NOT RUN locally, CI must verify revised exact PR HEAD. No external acceptance.
