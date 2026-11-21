# POS-MOB-009 | Direct basket quantity editing

Cashiers no longer need to tap "+" dozens of times when a product has a high quantity.

- Each nonmonetary basket line shows a numeric keypad field and an explicit "Uygula" action; keyboard Enter also applies. Existing +/- and remove remain unchanged.
- Only whole integer quantities from 1 to 999 are valid. Empty/zero/negative/decimal/oversized/letters are rejected; no hidden item removal or implicit zero quantity on blur.
- Quantity editor synchronizes with +/- operations and restored server draft quantities. The existing immutable model remains the authority for the 1..999 bound, and backend POS-BE-018 independently validates saved quantities.
- This is still an unpriced, unverified product identity draft; there is NO price, tax, payment, inventory commitment, sale or receipt.
- React Jest tests verify direct 40 units, synchronization with external +/- updates, invalid input refusal and max 999.
- Native hardware/physical POS numeric keypad tests remain with device owner. CI needs exact HEAD TypeScript/ESLint/Jest and source-contract success.
