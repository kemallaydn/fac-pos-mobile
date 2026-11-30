# POS-UX-027 | Batch preview approval is bound to exact intent

START 2026-11-30T10:15:02.765Z. Repo kemallaydn/fac-pos-mobile; baseline main `31df65bd7414722238bd554d8a6d7fc0deaa09c0`, backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`. Issue #251, branch `fix/pos-ux-027-batch-intent-guard`. Concurrent PR #250 CI pending and separate files.

Observed source: stale rendered `catalog-batch-apply` and `catalog-batch-cancel` can use/dismiss a newer preview due to reading latest React state rather than binding the presented Preview. Add exact identity guards, ensure synchronous invalidation on cancel/apply and on new preview/scope; test canceled/reopened and different targets. Existing two-phase read-only verification and transaction-disabled contract preserved. Local Node/Jest NOT RUN; GitHub CI exact HEAD mandatory. Android scanner/TalkBack/200% font/staging/provider NOT RUN.

## DURING 2026-11-30T10:15:56.733Z
- Source `3f1c509893993a139ee5fa79dd3d7e1a4368cd62`, formatting `254cf144b9e4c788d64dbd7ac9434ec112b792ca`: batch preview ref guard for apply/cancel, invalidation on new request, edit, scope, basket, app background/unmount; read-only re-verification unchanged.
- Test `6972a0911311ecb5fbb45885633ff84e917c523d`: light/dark old apply/cancel after canceled/reopened identical barcode and after replaced barcode target.
- PROJECT_STATUS commit `f4b743e8c1827ebd721acfb04b4fa76ffcb53c5d`. Local Node checks NOT RUN; exact PR HEAD CI required. Device tests not performed.
