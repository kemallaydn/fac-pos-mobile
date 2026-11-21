# POS-MOB-007 | Opt-in rapid barcode scan

- Operations > Barkod offers accessible "Hızlı tarama" switch (default OFF).
- After operator logs in, picks their authorized merchant/store and chooses a currently verified terminal, keyboard-wedge scanner Enter submits the existing authenticated catalog lookup.
- When rapid mode is ON, only a strictly parsed FOUND item whose barcode exactly matches the scan is immediately appended to the **quantity-only, volatile identity draft**. No claimed price/tax/stock reservation, payment, fiscal receipt, or device entitlement.
- Rapid mode OFF keeps the existing two-step inspect-then-add flow. The explicit "Ürünü sorgula" action always stays manual even if quick mode is ON.
- In-flight ref lock prevents duplicate Enter GETs. A change of barcode, terminal, store, session or mode invalidates stale responses; no pending response may be added after changing scope.
- Explicit UNKNOWN, NOT_FOUND, cross-barcode result and over-limit/identity-change failure never automatically add an item.
- Pure model preflight matches 80 unique product / 999 quantity cap and identity consistency; React Jest tests exercise auto-add once vs mismatched barcode and ensure no manual UUID input.
- Backend POS-BE-017 PR #43 adds an independent server-side barcode affinity check. Backend and mobile **each** defend against mismatched product identity.
- Source CI must be verified at exact HEAD. Real Android/hardware/paid receipt certification and authoritative price quote are still open.
