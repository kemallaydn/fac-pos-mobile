# POS-UX-016 | QuantityEditor scoped draft on product identity switch

State: STARTED, 2026-11-29 (UTC). Mobile main at START: `2b3870bbdbb317375b356b45718df29d8edfd541`. Backend main last observed `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`. Branch `fix/pos-ux-016-quantity-identity-reset`. Open mobile PR #234 HEAD `c86310ae2856535456726e17b6e98fae490172bb`, both exact-head CI queued; backend open PR 0.

Refs #201 Kasa quantity architecture, #164 market Kasa, #160 accessibility (source-only; hardware acceptance remains open).

## Source observation
`QuantityEditor` keeps controlled local draft and a validation warning. Its useEffect invalidates only on `quantity`. If a host reuses the mounted editor for another barcode with the **same quantity**, stale uncommitted quantity input and warning can remain under the new product's label. Current CatalogPanel maps keyed basket rows but the reusable editor should not assume callers always remount. This is identity/scope hygiene, not financial state.

## Goal
Reset local draft and warning when canonical `barcode` identity changes (in addition to quantity changes); do not reset on unrelated palette or description props, normal edits, or background line count. Add light/dark React TestRenderer regression for reusing a mounted editor with same quantity but a different barcode, warning clearing, no unexpected callback and explicit new-user quantity application. Retain existing role/label semantics and 1..999 validation.

## Boundaries & gates
No backend, native/hardware/PSP/fiscal, real price, VAT, stock or sales activation. Physical Android TalkBack/200% font/scanner/provider E2E NOT RUN. Exact-head **both** POS Mobile JavaScript baseline and source contracts must complete SUCCESS, PR mergeable; if #234 merges first, reconcile append-only status/plan and rerun exact-head CI. No local Node command executed through connected GitHub-only workflow.

## DURING
- Product-specific unsaved text and warnings must not carry to a reused `QuantityEditor` instance: scope the existing reset useEffect on `[quantity, barcode]` rather than quantity only. Added independent light/dark Jest switching to product B and C with same quantity, clearing both invalid warning and uncommitted 45, retaining explicit user apply only for new product. Existing callback/validation and testIDs unchanged. No direct device test; exact-head CI required.


## Reconcile after #234 merge (2026-11-29)
- Concurrent #234 passed exact-head JS and Source Contracts SUCCESS and squash merged onto mobile main at `98a863815d55d8463da44de723fa2f2ef1050a23`. Former POS-UX-016 branch `a3d8dfcf082835642904e382953c9848c2aec38c` had stale base and shared status/plan append-only conflict.
- Prepared a two-parent merge commit with former POS-UX-016 branch and new main; tree based on new main, preserving Fiyat Gör TalkBack code/tests and #233 basket actions; applied only QuantityEditor scoped input source/test/design/session and POS-UX-016 append-only status/plan notes.
- Prior #235 CI at former head is STALE for merge; both workflow checks must complete SUCCESS on exact current merge HEAD. Real Android TalkBack/200% font and scanner/provider tests NOT RUN.

## CI passed on old head and reconciliation after #237 (2026-11-29)
- Former exact head 0f628d6b2f79c474fe2cc5336b335481b0f2c30c: POS Mobile JavaScript baseline run 46281087405 completed SUCCESS (TypeScript, ESLint, Jest, HTTPS). Source contracts run 46281087431 was IN_PROGRESS on old SHA at reconciliation, not a passing result.
- Parallel #237 POS-UX-018 passed both head CI and squash merged into mobile main 40aa154fdff48eb73b29cded34956638b0643a9d. The latest main CatalogPanel scope-bound FOUND verification, tests and append-only documentation must be retained.
- New two-parent merge commit with parents former branch and 40aa154fdff48eb73b29cded34956638b0643a9d, base tree from current main plus ONLY POS-UX-016 QuantityEditor source/tests, design/session notes and append-only POS-UX-016 status/plan sections. Old JavaScript SUCCESS is STALE for the new head. Require TWO new exact-head completed SUCCESS workflows before merge.
- Real Android TalkBack/200% font/scanner/staging not run; pricing, tax, money, PSP/fiscal disabled.