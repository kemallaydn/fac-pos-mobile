# POS-UX-042 | History async error and stale preview cancellation

Date 2026-11-30T11:52:13.611Z, issue #281, branch fix/pos-ux-042-history-errors-preview-cancel, mobile main base 8a25ab0228da5e11b2e00100f79d9593bdaac482.

Source 3e410f1a240c82b04a78006768c7481c755dd60e: eight catch/finally paths use both matching generation and current latest-render session/backend URL/merchant/store/terminal. Preview cancel checks current scope and exact previewRef identity before state mutation.

Tests d212cdc978750b9a125e38325b9969da8dccfafe: light/dark deferred old history rejection after JWT+URL replacement, fresh history continues, old preview cancel cannot cancel new preview, new cancel still works.
PROJECT_STATUS c668d8436c5de5cdc04b8dd56f5e449cda8c5af7

No local Node/Jest/TS/ESLint. Require exact PR HEAD source-and-types and contracts completed SUCCESS and clean mergeability before squash; then verify new main CI. Android/scanner/TalkBack/200% font/staging/provider NOT RUN; backend/PSP/payments/native SDK unchanged.