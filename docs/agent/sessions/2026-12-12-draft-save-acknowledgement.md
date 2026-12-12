# POS-MOB-008 | Exact draft save acknowledgement and revision bounds

## STARTED | 2026-12-12 UTC

Connected GitHub editor; no local checkout. Mobile #420 merged `dcc9993732f849e627c7f6ca2d85179da7b03f1b` after combined-head 2027/2027 Jest and required JS/source SUCCESS; main CI pending. #421 queued/in progress; backend main `825432d10a1b5e15da768f73b91ab8cc76761873` Verify pending, #297 pending. Existing POS-MOB-008 client checks returned scope and revision but not exact ordered saved item identity; Java/PG V16 revision is positive int32 whereas mobile accepts arbitrary safe integers. Align client response history/detail and delete bounds, reject exhausted updates before HTTP, verify ordered acknowledgement fields for create/update, expose final-revision save-as without overwriting the prior draft. Independent from backend #297 deployment because int32 schema already exists. Preserve restore/delete, explicit create, no automatic retry, no financial authority. Unit Node client and Jest UI regressions; full local suite/device/staging NOT RUN, exact-head JS/source required.

## PAUSED_CI

Client cc713195, final-revision UI 9fa0ef25, Node contract tests 9ebd23eb, Jest UI regression 7e3bac8b, contract/status documentation 74882cd3/605fd051 committed. Successful acknowledgements require exact ordered items and revision; final int32 revision remains readable and deletable. Explicit save-as preserves previous draft; no automatic retry or financial activation. Full local JS/device/staging NOT RUN. Next: open PR, verify exact-head JavaScript and Source Contracts SUCCESS before squash, check main CI separately.

## FOLLOW_UP | 2026-12-12 UTC

Original #422 head 71641fee Source Contracts SUCCESS, JavaScript queued at inspection. Review found retained enabled save/save-as handlers could dispatch duplicate POST or stale PUT after settlement. Source 9563d2be retires the rendered action generation on admitted save/restore and scope/adoption/deletion changes; disabled rendered handlers remain inert. Three Jest regressions be0347df cover success, rejection and previously disabled callbacks; fresh explicit actions remain available and no automatic retries added. Previous head CI is not sufficient for this follow-up. Require both checks on final exact head, no local full suite/device/staging run.
