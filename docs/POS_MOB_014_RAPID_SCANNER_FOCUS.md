# POS-MOB-014 | Barcode scanner focus retention

## Cashier workflow
- When the cashier enables rapid scan **after choosing an authorized server-returned terminal**, focus returns to the barcode input. Activating rapid scan before selecting a terminal does not unlock barcode lookup.
- React Native 0.88.1 `TextInput submitBehavior="submit"` keeps input focus after the hardware keyboard-wedge scanner sends Enter. A successful FOUND identity lookup clears the input and the cashier can scan again without touching the screen.
- The existing server-verified barcode equality, 80 item / 999 quantity limits, double-submit guard and no-price/no-payment boundary are unchanged.
- If server returns UNKNOWN, NOT_FOUND, authorization error or invalid barcode, the app never auto-adds a product. No fake retry, queue, stock reservation or money state is introduced.
- When merchant/store/session/terminal is invalid, automatic focus is not initiated. Optional terminal-list refresh and switching to another terminal are blocked while the local identity-only basket is nonempty; the cashier must save a separately authorized draft or explicitly confirm the local clear. Logout or loss of authorized scope still immediately clears the basket. See [LEG-026](design/LEG_026_LOCAL_BASKET_CLEAR_GUARD.md).
- This is input focus handling for *keyboard-emulating* scanners, **not** proof of native camera scanning, certified device integration or physical hardware functionality.

## Verification
- Existing React Jest terminal selection and fast barcode tests assert `submitBehavior="submit"` and `returnKeyType="done"`; full TypeScript/ESLint/Jest and Node contract CI must pass on the PR exact HEAD.
- Physical Android and vendor scanner behavior remains the user's responsibility.
