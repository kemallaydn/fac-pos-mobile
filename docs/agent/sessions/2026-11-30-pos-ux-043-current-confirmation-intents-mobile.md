# POS-UX-043 | Current confirmation-intent guards for owned drafts

## START (2026-11-30T12:15:18.771Z)

- Agent: ChatGPT GPT-6 via connected GitHub API; repo: `kemallaydn/fac-pos-mobile`.
- State: **STARTED**; branch `fix/pos-ux-043-current-confirmation-intents`; verified mobile main `33b941ab3ea1bc5d7fdbe3198b315a5c928dbe4f`. Partner backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`.
- Issue https://github.com/kemallaydn/fac-pos-mobile/issues/283; resumed from merged #282, checkpoint `docs/agent/sessions/2026-11-30-pos-ux-042-history-errors-preview-cancel-mobile.md`.
- Live baseline: mobile main JavaScript and source contracts push CI SUCCESS, 0 open mobile PRs, 0 open backend PRs. No local checkout to inspect; local uncommitted state NOT CHECKED.
- Evidence: `OwnDraftHistoryPanel` already gates preview cancel against `previewRef.current === preview`. Stale same-session delete, restore and preview-apply handlers do not check exact confirmation identity; select-row handlers only compare IDs/version, so old events may still act after a same-version refresh.
- Objective: reject stale intent/preview and old list-row closures, preserve dual confirmation, version, local basket fingerprint, timeout-safe behavior.
- Planned paths: `src/features/catalog/OwnDraftHistoryPanel.tsx`, `__tests__/OwnDraftHistoryPanel.test.tsx`, `PROJECT_STATUS.md`, this checkpoint.
- No backend/PSP/payment/native SDK changes; no real price/stock/VAT authority. Local Jest/TS/ESLint and Android/scanner/TalkBack/font/staging/provider NOT RUN at START.
- NEXT: implement targeted guards, tests, PR and exact-head CI verification.

## CHECKPOINT (2026-11-30T12:15:59.685Z) | IN_PROGRESS

- Code committed: `e8b15bada86eb1e3f4decabc2a46188fc0f5d40d` in `src/features/catalog/OwnDraftHistoryPanel.tsx`. Exact current history/list and confirmation/preview reference gates added; current valid double-confirmation unchanged.
- Tests committed: `c48e037d4b074e28fefab30f5f56b53291a42d80` in `__tests__/OwnDraftHistoryPanel.test.tsx`; two new light/dark parameterized tests cover stale same-scope delete, restore, row and preview-apply with fresh handler regressions.
- Status docs commit: `7adf8834d955d67fb4ccba3f42454a65ef0d6065`. Local runtime tests NOT RUN; PR CI pending. No device/backend/provider/financial changes.
- NEXT: open PR, verify exact-head JS/TS/ESLint/Jest and source-contract workflows; if failure repair, if SUCCESS and mergeable squash.

## PAUSE (2026-11-30T12:20:45.284Z) | BLOCKED_EXTERNAL

- PR #284 remains **OPEN / NOT MERGED**, issue #283 remains OPEN. Updated branch source HEAD before this checkpoint: `2d38cac142ac75493b6d4f28260d89dd02d2a794`.
- Implementation commits: `e8b15bada86eb1e3f4decabc2a46188fc0f5d40d`, `91fac0044cab520c293e25ee229ff1ff2f7df1b7`, `2d38cac142ac75493b6d4f28260d89dd02d2a794`. Test commits: `c48e037d4b074e28fefab30f5f56b53291a42d80`, `f1e7d8b59be6f15380081bc9e657edfbd7d8f9d6`.
- Earlier exact heads `f2be57a...` and `f1e7d8b...` had failing Jest. Failure logs were inspected and repaired: unique delete prompt identity, React test renderer composite/native node expectations, then history-list version guard even for reused array instances.
- Final pre-checkpoint source HEAD `2d38cac...`: contracts run [46417582356](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46417582356) **SUCCESS**. JavaScript run [46417582514](https://github.com/kemallaydn/fac-pos-mobile/actions/runs/46417582514) **FAILURE / INFRA BLOCKER**, at free-disk preflight: `At least 4 GiB free disk required for npm ci`. TypeScript/ESLint/Jest were **NOT RUN on this final head**. Do not call this source validated and do NOT merge.
- Runner: self-hosted `fac-pos-mobile` on Mac host. No runner disk access via connected GitHub API; no workflow threshold weakening, no unverified cleanup. Android/scanner/TalkBack/200% font/staging/provider NOT RUN. No financial/backend/native changes.
- NEXT 1: Operator free >=4 GiB on runner while preserving runners, caches needed for other projects and credentials (inspect disk first). NEXT 2: rerun both exact-current-head workflows, verify JS TypeScript/ESLint/Jest/HTTP and contracts **SUCCESS**. NEXT 3: only if clean/mergeable, squash #284 with expected current SHA and verify post-merge main CI.
