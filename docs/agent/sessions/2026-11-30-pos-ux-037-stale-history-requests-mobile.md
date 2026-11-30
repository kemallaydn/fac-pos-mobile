# POS-UX-037 | Stale history native callback HTTP guard

Date 2026-11-30T11:22:55.112Z. Issue #271. Branch fix/pos-ux-037-stale-history-requests. Mobile main base 58c8ca2a76948aa7f7893582469cd7ccee94fd36. Backend unchanged 952ca9c99d7b0dae546d489c5cece2ad83a05ad5.

Cause: OwnDraftHistoryPanel current() validated only captured session/store. Retained native callbacks could start legacy bearer GET/DELETE after a newer session/origin rendered before cleanup. Source 1e987914f4f45ae415735a80608eb451b54f6931 adds render-time latestScope ref and equality checks before any history operation. Existing sessionHasValidScope, merchant/store authorization and generation checks kept.

Tests 1fe763437fcf36bc7257b2dce39190de2551cff6 light/dark: capture stale first-session load, delete-confirm and row press; update JWT and backend origin; stale callbacks do not dispatch GET/DELETE or onDeleted; fresh latest callback uses replacement JWT. PROJECT_STATUS 84c190e74ed28568c5cbd0f1d8d2b0d4a47830ab.

Local TS/Jest/ESLint NOT RUN. Exact current PR HEAD source-and-types and contracts must both complete SUCCESS, GitHub clean, squash merge with expected SHA, verify new main CI. No backend/PSP/payment/native SDK changes. Real Android/scanner/TalkBack/200% font/staging/provider NOT RUN.
