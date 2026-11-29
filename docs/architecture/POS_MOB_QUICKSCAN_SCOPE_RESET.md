# POS-MOB | Prevent inherited rapid auto-add after session changes

Refs mobile #157, #78, #164. A PIN/merchant/store/API context change must not carry another operator's optional quick-scan mode into a fresh trusted terminal. Existing CatalogPanel invalidation resets barcode, basket search/sort, terminal list and found result; this source-only patch adds `setQuickScan(false)` in that same effect.

Quick scan starts OFF and remains user-toggleable only after scope/terminal validation; ordinary barcode edits, line count updates and recognized terminal requests do not disable current session's explicit preference. This is a front-end fail-closed behavior, not evidence of native scanner, provider or terminal acceptance.

Light/dark Jest source tests cover initial OFF, ON by operator, logout, restored scope OFF, eligible terminal reselection still OFF and explicit ON. Both exact-head JS and source-contract GitHub Actions required. Real HID/native hardware scanner, Android keyboard/TalkBack and provider/staging E2E NOT RUN. Pricing, stock, VAT and payment disabled.
