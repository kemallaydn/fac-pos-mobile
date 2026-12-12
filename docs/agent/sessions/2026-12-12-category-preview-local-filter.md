# LEG-017 #81 | Local filter of loaded category product identities

## STARTED 2026-12-12 UTC

Connected GitHub editor, no local checkout. Mobile main 1062d0a529ca092900dda3fcd43ca84a7b8c1060 after #412; main JS/source 48981899010/48981898983 SUCCESS at prior observation. Independent #413 exact head 881bb93894a9db69449943060cd61599a0a78b3f JS SUCCESS; Source Contracts running. Backend main fb87e20409c404902e4c2929f238f899425830c1 main Verify SUCCESS, #294 Verify running. Refs #81, #327. Frozen Home/Small/index.js at 6e58d67e28e2383cfb5152a43b7ae5d874d92718 observes categoryNo grouping and barcode dedup in getProductList; modern local filtering of already loaded proposal identities is proposed UX, not proof of active legacy taxonomy. Add Turkish case-aware literal description/SKU filter and explicit loaded-match counts, distinct no-match and server-empty states. Preserve manual pagination and scope guards; no implicit GET or basket action. Reset filter on refresh, read failure, scope/background; retain across successful explicit next page. Reject malformed filter and stale load-owned edit callbacks. No price/stock/payment, native/provider or rollout changes. Local full JS/device/staging NOT RUN; exact-head required JS and Source Contracts before squash. Append status away from #413 prepended hunk.

## PAUSED_CI

Added scoped local product name/SKU filter with loaded-match count and distinct empty/invalid states. Manual next page preserves the filter, refresh/failure/scope reset clears it. Retired page-owned edit callbacks and disabled retained read callbacks cannot dispatch. Three Jest cases authored for both themes and read failure/scope change. Full local suite/device/staging NOT RUN; exact-head JS/source required. No financial or production changes. Next: review CI and squash only after success.

## Review correction

ASCII SKU codes now use locale-independent lower-case comparison; Turkish locale comparison remains for descriptions. The case-insensitive SKU regression uses lower-case `sku-fig` against `SKU-FIG`. Exact new-head CI required; earlier runs cannot authorize merge.
