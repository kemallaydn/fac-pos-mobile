# POS-REF-004 | Terminal candidate immutable snapshot
## STARTED 2026-12-01T13:19:28.726Z

- Repo: `kemallaydn/fac-pos-mobile`, GitHub-connected assistant; branch `fix/pos-ref-004-immutable-terminal-candidates` from verified mobile main `edfb2b14e77c087f13f49c0096ebda3285be761b`. Partner backend main after PR #175 is `7472b84857b5b79d3b845c3312c731fd0c91204f`. Open PR state at start: mobile 0, backend 0 (backend #175 just merged).
- Task [source-scoped issue #323](https://github.com/kemallaydn/fac-pos-mobile/issues/323); parent architecture #177 remains OPEN.
- Read root AGENTS, AI_HANDOFF, SESSION_STATE, agent session protocol, terminal architecture and source code. GitHub connector only: no local checkout/uncommitted work inspected.
- Source finding: `useEligibleTerminalState.accept` retains the caller-provided `items` array and its mutable object references, despite type-level readonly and source docs calling them an immutable candidate snapshot. A later external mutation can change `canSelect` ID/code comparisons without another verified GET. This is a source-observed potential mutation hazard, NOT a real-device incident.
- Scope: copy the two allowlisted `id` and `code` terminal fields into an owned, frozen list; maintain original sequence and current epoch/selection checks. Add ReactTestRenderer regression for post-accept list/object mutation and old refresh callbacks; preserve Kasa and Fiyat Gör UI.
- Expected code: `src/features/terminal/useEligibleTerminalState.ts`, new `__tests__/EligibleTerminalCandidateSnapshot.test.tsx`, docs/architecture note, `PROJECT_STATUS.md`, this session.
- No backend/API/contract changes, no real terminal hardware, PSP/payment/fiscal/PMS/price/stock/quote, no SDK/flags. Real Android/TalkBack/font/physical-terminal/provider tests NOT RUN. Parent #177 still OPEN.
- Local TS/ESLint/Jest NOT RUN (GitHub connector authoring). Exact PR HEAD POS Mobile JavaScript and Source Contracts must complete SUCCESS before clean expected-SHA squash.
- First next action: implement candidate snapshot and tests, create PR linked to #323.

## CHECKPOINTS

## CHECKPOINT 2026-12-01T13:19:58.101Z | IN_PROGRESS / SOURCE COMMITTED NEXT

- `src/features/terminal/useEligibleTerminalState.ts`: cloned and froze exact ID/code candidate list at acceptance; does not broaden eligibility.
- `__tests__/EligibleTerminalCandidateSnapshot.test.tsx`: new ReactTestRenderer regression for provider array/object mutation, injected candidate code and list-refresh/scope stale closures.
- `docs/architecture/POS_REF_001_SHARED_TERMINAL_CHOICES.md` and `PROJECT_STATUS.md` updated with source-only claims and external blockers.
- Local TS/ESLint/Jest NOT RUN; exact PR-head JavaScript and Source Contracts CI required. Next: open PR and inspect both workflows, fix failures before expected-SHA squash. Parent #177 stays OPEN.
