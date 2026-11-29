# POS-UX-013 | Kasa found identity TalkBack label
STARTED 2026-11-29 UTC
Main 3c55e6539de4a3bc0d8dc7179689b86be545dcb3, branch feat/pos-ux-013-found-identity-a11y
Refs: LEG-137 #160, Kasa #164. Source-only partial, physical device acceptance remains OPEN.

Observed: CatalogPanel renders FOUND identity title + stock code/barcode as separate native Text nodes, without one explicit TalkBack label and without the 'price unverified' qualifier on that row. A product identity is not a financial quote.
Goal: group the FOUND identity summary as an accessible RN View with full name, stock code, barcode and unverified price status; keep child Text layout, actions, authorization guards and disabled financial behavior unchanged. Add light/dark and scoped privacy Jest tests. Do not claim hardware, provider, money or fiscal acceptance.
Exact-head JavaScript baseline and source contracts both SUCCESS before merge. No local Node/Android device tests in GitHub-only session.

## DURING / CI gate
- Added dedicated `catalog-found-summary` accessible View grouping read-only identity text and price/stock unverified note; add action remains outside accessible group. Added light/dark verification and scope revoke tests in CatalogTerminalPicker.test.tsx. No native/hardware/financial change. Real Android TalkBack/screenshots NOT RUN. Exact HEAD both CI workflows before merge.
