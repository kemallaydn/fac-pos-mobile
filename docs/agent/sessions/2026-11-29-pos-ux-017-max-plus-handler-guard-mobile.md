# POS-UX-017 | Basket plus handler defense at max 999

State: STARTED, 2026-11-29 UTC. Branch: `fix/pos-ux-017-max-plus-handler-guard`. Mobile main at START: `98a863815d55d8463da44de723fa2f2ef1050a23`; backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5` with 0 open PR. Concurrent mobile PR #235 exact HEAD `0f628d6b2f79c474fe2cc5336b335481b0f2c30c`; both required CI queued/pending. No new financial authority.

Refs #201 basket quantity architecture; #164 market Kasa. Existing `CatalogBasketQuantityActions` plus Pressable is visually disabled at 999, but its `onPress` closure still emits 1000 if invoked by a stale queued programmatic/accessibility callback. The trusted basket reducer rejects 1000 (INVALID_QUANTITY); render-layer hardening can instead prevent the invalid dispatch in the first place. This is a defensive guard, not a new acceptance claim.

## Small scope
- Guard plus event handler itself when quantity >= 999, preserving disabled prop/state, native testID, text, 56dp action, minus/removal, and parent callback at 1..998.
- Jest in light/dark: at 998 emits 999, at 999 disabled and even directly invoked stale callback emits nothing. Existing integration suite remains; no editor/PriceLookup files change.
- Append status/plan and source design note; check exact-head JS baseline and source contracts completed SUCCESS before merge. Real device scanner, TalkBack, 200% font, staging/provider tests NOT RUN. No money, terminal/native SDK/PSP/fiscal or backend action.


## DURING / source checkpoint
- Hardened `CatalogBasketQuantityActions` plus handler to skip dispatch if line.quantity >= 999, in addition to existing native disabled prop/state. No change to native testIDs/labels, styles, minus/removal or parent quantity state. Added direct stale-handler React TestRenderer Jest for light/dark, valid 998→999 and forbidden 999→1000, plus minus preserved. No local Node/Android run (GitHub is the verified CI authority). All exact-head workflows must complete SUCCESS before merge.

## CI passed on old head; reconciliation after #237 (2026-11-29)
- Former exact head 5d62044d4db8aa0b52801a27cae26638bc204e9a: JavaScript baseline #46281348709 completed SUCCESS and source contracts #46281348683 completed SUCCESS, but #237 merged before this PR so it was non-mergeable with shared append-only docs.
- New main 40aa154fdff48eb73b29cded34956638b0643a9d contains #237's CatalogPanel scope-bound FOUND security. New two-parent merge commit keeps main as tree baseline and carries only the six POS-UX-017 paths. To avoid future #235 EOF append conflicts, POS-UX-017 status/plan headings were inserted **before** the existing POS-UX-018 sections, preserving all #237 lines rather than appending both at same EOF.
- Old both-HEAD CI SUCCESS is STALE after a new commit. Require BOTH new exact-head workflow statuses completed SUCCESS and PR mergeable before squash merge. No Android scanner/TalkBack/200% font, staging, backend, money/PSP/fiscal changes.