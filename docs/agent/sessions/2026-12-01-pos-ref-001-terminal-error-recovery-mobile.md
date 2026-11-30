# POS-REF-001 | Eligible terminal failure/recovery matrix
## STARTED (2026-12-01)
- Scope: tests/docs-only sub-slice of existing parent issue #177, which remains OPEN for hardware/provider and the full application acceptance matrix.
- Live mobile main at start: `8934383a39b4fd9c10f445b20aa485a5ef29d51b` (PR #305 merged), prior exact head JS/Source Contracts SUCCESS. The #305 post-merge main source contracts #46512874880 SUCCESS; main JS #46512874894 QUEUED at checkpoint, do not treat as green yet.
- Live backend main at start: `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`; no open backend PR.
- Branch: `test/pos-ref-001-terminal-failure-matrix`. No local checkout or dirty workspace was inspected, all edits through GitHub source API.
- Goal: source-only negative-flow regression on *both* Catalog and PriceLookup for eligible-terminal list UNAUTHORIZED, FORBIDDEN, TIMEOUT; fail closed and no identity lookup or terminal selection; safe explicit retry can recover with a fresh server eligibility list. Keep already implemented behavior, avoid new authority/API.
- Tests to add in existing `__tests__/CatalogTerminalPicker.test.tsx` and `__tests__/PriceLookupPanel.test.tsx` for light and dark palettes, verifying error messaging, selection absence and deliberate retry to valid read-only lookup.
- Not changing: backend, device vendor SDK, money/PSP/PMS price/stock/tax, payment/fiscal, signing, app release. Android phone/tablet, physical scanner, TalkBack/200%-font, approved provider/staging NOT RUN.
- Local Jest/TypeScript/ESLint NOT RUN. Merge requires BOTH JavaScript and Source Contracts workflows SUCCESS at exact current PR HEAD, clean mergeability and expected-SHA squash.
## NEXT
1. Add exact error/recovery regressions for each screen.
2. Update architecture/status and durable checkpoint.
3. Open PR and inspect exact HEAD CI; merge only on green.

## IN_PROGRESS
- Catalog 6 cases (light/dark x UNAUTHORIZED/FORBIDDEN/TIMEOUT) committed at `88a1cf60b989056a241995eb3b8984bf58d29c7a`.
- PriceLookup 6 cases committed at `1b40a157fcef422e495a66b259ea80925fcf40a9`.
- PROJECT_STATUS `6ae2eb3b63ff17d0fe972e6b3971926e5417999e`, terminal architecture note `d656caa2b88cd6fdedfddd4da2023f0944bd8cb3`.
- New regressions require terminal list failures to keep choices/search blocked and prevent catalog calls; only explicit server-eligible list retry may restore read-only barcode GET. No app implementation changes.
- Local tests NOT RUN. Current PR-head exact CI needs inspection before merge.
- Parent #177 remains OPEN with physical device/provider/staging blocker. No financial capability enabled.
