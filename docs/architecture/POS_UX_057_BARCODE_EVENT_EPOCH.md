# POS-UX-057 | Read-only barcode event epochs

## Source-observed gap
- Both Kasa Catalog and Fiyat Gör already tie native callbacks to valid authenticated session, verified merchant/store, server-listed terminal and unique terminal-selection intent.
- A rendered Enter/search handler, however, still captures a barcode string. In the same terminal, A->B->A does not change terminal scope; a retained first-A handler may start a read-only HTTP GET for A, or quick-scan may add an unintended identity-only line.
- A prior requestVersion generation guard protects delayed *responses* and duplicate in-flight requests, but a stale native callback may create a fresh requestVersion. This is source analysis, not a field incident.

## Source-only fix
- Shared `useBarcodeReadIntent` keeps unique rendered-input identity and unique latest-read identity. `acceptInput` retires old Enter/search callbacks synchronously on every native text change, while allowing multiple current `onChangeText` events in a React batch.
- The next render binds a fresh submit identity even when text returns A->B->A; old input closures from a previous committed text are rejected. A tiny reducer revision forces this render if a batched input change returns to the original string (React could otherwise skip it and leave current Enter disabled). Current Enter/search, valid manual retry and quick-scan remain functional.
- Terminal change/refresh and quick-scan preference toggles retire previous submit intent. Successful quick-scan auto-add retires a previous barcode before resetting text to blank.
- Catalog and Fiyat Gör light/dark React tests cover old A Enter/search/edit with same terminal, current A lookup, same-batch input changes, no stale product add and no price or payment implication.

## Still blocked
- Exact PR-head CI TypeScript, ESLint, full Jest/HTTPS and Source Contracts SUCCESS before SHA-locked squash. Local tests were NOT RUN during GitHub authoring.
- Related LEG-010 #78 and terminal parent #177 remain OPEN. Native Android HID scanner, vendor SDK events, focus/500ms debounce, rapid physical scans, TalkBack/200% font, approved provider staging and real device/payment/fiscal certification NOT RUN.
- No backend/SDK, monetary price/stock/VAT, PSP/payment, receipt, API or release flags changed.
