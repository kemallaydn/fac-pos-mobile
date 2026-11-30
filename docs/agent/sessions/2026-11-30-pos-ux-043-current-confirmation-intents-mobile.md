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
