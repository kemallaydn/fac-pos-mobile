# LEG-016/018 | Mobile internal catalog label Unicode admission

## STARTED 2026-12-12 UTC

Connected GitHub editor, no local checkout. Mobile main 1062d0a529ca092900dda3fcd43ca84a7b8c1060, exact main JS/source runs 48981899010/48981898983 SUCCESS. No open mobile PR. Backend main fb87e20409c404902e4c2929f238f899425830c1, Verify 48981627489 SUCCESS; partner #294 head 0fe0992f9707c91ecbb625472733359afab99a24 Verify 48981851851 in progress. Refs mobile #327, backend #100/#101/#294. Frozen Home/Small/index.js at 6e58d67e28e2383cfb5152a43b7ae5d874d92718 provides observed legacy identity listing, not approved legacy write semantics. Current mobile raw search admits well-formed Unicode but product/category label writes and several internal-only identity response decoders still accept malformed UTF-16 and C1 controls. Share a literal label predicate for internal writes, reads and three admin forms; preserve existing JS trim and UTF-16 length rules and exact Turkish/supplementary labels. Reject bad requests before transport, reject malformed returned identity, never reinterpret as price/stock or unlock checkout. Existing product/category APIs, permissions, flags and no-automatic-retry behavior unchanged. Add focused Jest and source-contract regressions. Full local tests/device/staging NOT RUN. Exact-head JS and Source Contracts SUCCESS required before squash.

## IN_PROGRESS

Shared label predicate implemented in three forms and eight request/response admission sites. UI regressions for disabled malformed labels and exact valid names authored. Next: add API regression tests and exact-head CI. Full local tests/device/staging NOT RUN.

## PAUSED_CI

API regressions added for all eight updated admission sites, including invalid surrogates/C1 controls, exact valid Turkish and supplementary write roundtrips, and source-contract fixtures. Local full tests NOT RUN; exact-head JS and Source Contracts required. Hardware/staging/provider/finance acceptance separate. Next: check exact-head CI and squash only when all required checks pass.
