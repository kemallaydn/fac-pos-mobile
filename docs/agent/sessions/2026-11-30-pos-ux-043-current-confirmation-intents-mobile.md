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
