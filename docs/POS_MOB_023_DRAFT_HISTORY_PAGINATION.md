# POS-MOB-023 | Older own UNPRICED draft pages

The saved-draft panel keeps at most one 10-row metadata page in memory. When a full page is displayed, the operator can explicitly load older records using the last row's exact UTC Instant and UUID. The first-page button always starts fresh. Each request uses the same bearer, merchant/store/terminal and the backend independently reauthorizes. No total count or snapshot is implied; a full last page may lead to an empty next page. Concurrent edits can move records into the first page.

The strict client rejects partial/invalid cursors before transport and any row not strictly older than the cursor or preceding row (including exact microseconds and UUID ties). This also prevents a server ignoring the cursor from repeating the first page. Changing page revokes all prior delete/restore confirmation and preview; session/scope/background invalidation clears history. The basket, draft version and all money/provider fields are unchanged. Existing final restore and delete authorization/CAS remain intact.

Backend dependency: POS-BE-023 PR #50. Deploy backend first. Transport and Jest tests added for cursor, ordering, same-page rejection, one-request behavior, first-page reset and basket protection. Exact-head Node/TS/ESLint/Jest CI required; NOT RUN at authoring. Physical device and all payment/fiscal operations remain outside this change.
