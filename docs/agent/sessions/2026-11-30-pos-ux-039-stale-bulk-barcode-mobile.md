# POS-UX-039 | Stale bulk barcode callback guard

2026-11-30T11:33:43.600Z Issue #275, branch fix/pos-ux-039-stale-bulk-barcode, base mobile main 1b1c31607b66f1a7f484be57f28076cfe3aa30e3. Backend unchanged 952ca9c99d7b0dae546d489c5cece2ad83a05ad5.

Cause: BulkBarcodePanel.authorized() was closure-based; old native onChangeText/verify could mutate new scope or issue old JWT lookup. Source ea232fcfcc5bfaaece57975eeddafefe950c4669 introduces render-time latestScope session, URL, store, terminal guard in authorized(), and fences edit() prior to state mutation. Existing prepare, verify, apply authorized gates inherit latest-scope check. Test e3abe9b0de8b6c03f44a62ed819753e87039132f validates old callback no-op and new JWT lookup across light/dark. PROJECT_STATUS 44259f31c14062c2086ba182e698a78270136155.

Local tests NOT RUN. Require exact latest PR HEAD source-and-types (TS/ESLint/Jest) + contracts both completed SUCCESS, clean mergeability then squash with expected SHA and verify post-main checks. No backend, PSP, payments, native SDK changes. Android/scanner/TalkBack/200% font/staging/provider tests NOT RUN.
