# POS-UX-027/039/040 #251/#275/#277 — batch barcode foreground and exact operator scope

- STARTED: integration 2cb0f307df01db338b265edd27e94446071519c1. Existing batch verifier checks background event and latest session object, but not synchronous active state or in-place changed bearer/context. Reuse shared foreground and terminal scope guards so admitted batch cannot send another group/read/preview/atomic add outside exact current scope. Existing bounds, two-step verification and basket unchanged.
- Test direct unknown state and late first group, resumed old callback, in-place bearer replacement and fresh read.

## END
- Combined 119/119 Jest suites / 2160 tests, 294/294 source contracts, TypeScript/diff-check PASS. Regression verifies four distinct scans stop after first group of three during unknown state, prior action retired, exact in-place bearer replacement blocked, fresh two-step atomic add works. No external acceptance, payment or main merge.
