# POS-MOB-003: App shell safety and navigation contract

The first functional UI has three local screens only:

- **Başlangıç**: deployment readiness messages. No network call is executed from the UI.
- **İşlemler**: read-only descriptions of unimplemented barcode, sale, payment, refund and closing. Disabled operations are never rendered as actionable buttons.
- **Ayarlar**: initially developer status only. Superseded in POS-MOB-004A by a manual HTTPS URL input for anonymous ping, without credential entry or persistence.

## Safety guarantees
- Navigation actions change only React local state. App cold restart always starts at Başlangıç.
- The app shell navigation itself does not invoke network calls. POS-MOB-004A adds a separate, user-triggered read-only ping component. No bank, PSP, TMS, fiscal, terminal or journal actions.
- No local UI badge is proof of payment, approved terminal or network availability.
- Exact backend contract currently includes only `GET /api/v1/system/ping` (anonymous) and `GET /api/v1/auth/me` (bearer required). Identity, store and terminal UX remain blocked until backend implements proper login and provisioning contract.
- Dark/light semantic palette supports text readability; 56 dp minimum tab targets; tablet sidebar threshold is 768 dp. Hardware keyboard/scanner and accessibility require on-device checks.

## Tests
- `tests/pos-shell-model.test.mjs`: pure viewport, route rejection, planned operation and palette tests.
- `__tests__/App.test.tsx`: Jest render + local navigation smoke.
- Required CI: real `npm ci`, TypeScript noEmit, ESLint, Jest and source-contracts on existing `fac-pos-mobile` runner.

No Android/iOS build or physical POS validation in this task.
