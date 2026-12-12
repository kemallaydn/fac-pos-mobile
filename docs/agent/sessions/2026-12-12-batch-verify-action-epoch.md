# LEG-021 #85 | Batch verification action admission

## STARTED 2026-12-12 UTC

Connected GitHub editor; no local checkout. Mobile main 62160e69f6bb3b48d27c58377921c9673f195f0e, post-merge JS/source runs 48978698926/48978698687 queued, #409 exact-head both SUCCESS. #410 pending. Backend main at last verified baseline 6c2f14a672abc85bf05e0f91b1225102ac9c6295; #291 full Verify pending. Frozen legacy BasketItems.js @ 6e58d67e28e2383cfb5152a43b7ae5d874d92718 groups quantity by barcode. Modern explicit two-phase unpriced identity batch verification is proposed; not a provider contract. Current raw equality does not distinguish A->B->A or an already consumed verify handler; a disabled callback can dispatch later and replace an approved preview. Bind verify to current rendered generation, consume it once, force a fresh render on generation changes and retire on cancel/scope/basket/background. Existing raw-on-scope-change behavior and exact identity recheck unchanged. No financial/provider, native, stock, price or rollout change. Local full suite/device/staging NOT RUN. Next: focused Jest regressions, exact-head CI and squash only when green.

## PAUSED_CI

Verification now requires an enabled, unconsumed render-owned generation; every edit, scope/line/background invalidation, verification and cancellation advances it. Same-batch A->B->A forces render. Final apply remains a separate server identity recheck and atomic local callback. Three Jest regressions authored for both themes, old/disabled action, same-value round trip and explicit fresh confirmation. Full local suite/device/staging NOT RUN; exact-head JS and Source Contracts required. Next verify CI, squash if green and post final evidence. No stock/pricing/payment/provider change.
