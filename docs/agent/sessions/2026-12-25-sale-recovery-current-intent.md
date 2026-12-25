# POS-MOB-039/041/044 — exact read intent recovery

- STARTED: verified integration dda09dfed13494948fbf1d14bb81e30160c62ffd. Scope/identity read-only selection callbacks and explicit confirmation may otherwise be retained across edits and operator/context reuse. Bind exact memory actor and selected input/result generation, invalidate action callbacks before any new read. No changes to financial submission or native journal, provider/production, API/schema.
- Tests stale confirmed action after edit, current action succeeds, retired scope callback after reused object/store change. External acceptance separate.

## END
- Combined 119/119 Jest suites / 2156/2156 tests, 293/293 source contracts, TypeScript/diff-check PASS. Retained explicit query/case callbacks cannot reuse edited identity or changed in-memory bearer; fresh verified read works. No main merge, CI, external acceptance, provider/payment action.
