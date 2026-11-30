# POS-UX-041 | Stale draft failures and pending lock isolation

Date 2026-11-30T11:47:14.917Z; issue #279; mobile main 8cd1163f94f3d24b1638e812dcc51e67459542cd; backend unchanged.

Root: old draft save/restore async rejection and finally only verified request generation, not latest auth scope. Pending lock could block new user and old error could write notice.

Source: aafa5dbe1677bce4912cb7a8319561097744acfd guards both catch/finally with current scope; 36f785d3b8f51403237cc6e161f6460bc3cc86e9 resets generation, pending, saved/ack, confirmation and notice on session/URL/store/terminal changes.

Jest: 2d366f6429c36c213bd8574731ab44e5d971b806; 4055100cabebad79716dc06e7dba1a5b82ef5c87: light/dark delayed old save and restore failure, fresh save with replacement JWT succeeds, stale error cannot overwrite acknowledgment.

PROJECT_STATUS c2385895dfa2263e32e1ba8f8c905a99be1a0bc4.

Local Jest/TS/ESLint not run; require both exact head CI checks SUCCESS and clean PR before squash. Real Android/scanner/TalkBack/200% font/staging/provider NOT RUN. Backend/payment/PSP/native untouched.