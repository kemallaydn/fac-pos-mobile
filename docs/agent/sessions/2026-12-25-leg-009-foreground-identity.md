# LEG-009 #77 / LEG-010 #78 — foreground-only scanner identity reads

- STARTED: integration faee9f59c4fdf26cde6069a64dfebd808aab521c. Existing terminal and barcode epoch guards do not observe app lifecycle. Late quick-scan identity response may auto-add after background; old manual callback may read while lifecycle unconfirmed. Add separate foreground epoch only to read/native action paths in Kasa and Fiyat Gör. Preserve basket, selected terminal, preferences; no auto-request on resume, no pricing/payment/native SDK changes.
- Source test late response without AppState event, background/resume callback retirement and fresh read. Physical HID/device gate remains open.

## END
- 59/59 focused, combined 119/119 Jest suites / 2158 tests, 294/294 source contracts, TypeScript/diff-check PASS. Existing renderer fixtures explicitly model active lifecycle. Late quick-scan FOUND cannot add; manual read after resume works and terminal remains selected. No new pricing/financial/device authority; #77/#78 remain open.
