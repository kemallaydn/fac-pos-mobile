# LEG-134 #157 / LEG-010 #78 — explicit scanner/manual input mode

- STARTED: integration b17029c086e83cbebcdfef2d40b6fa0819243406. Existing Kasa and Fiyat Gör use controlled TextInput/Enter and explicit refocus; legacy evidence and brief explicitly separate keyboard/manual mode. Add operator-selected keyboard-wedge mode using React Native showSoftInputOnFocus=false and manual mode true, default existing manual behavior. No vendor native SDK, camera, auto lookup/auto add, financial or storage change. Mode scope bound to exact terminal/actor, old input actions retire; local text preserved. Source tests only by user direction; actual IME/HID remains unverified.

## END
- Both actual Kasa/Fiyat Gör source screens verify default manual mode, authorized keyboard-wedge preference, preservation of barcode, retired native inputs/submit and old scope, no request on toggle, busy no mode change and fresh explicit lookup. Combined 120/120 Jest suites / 2172 tests, 298/298 Node contracts, 85/85 Python source/SQLite harness, TS/diff and lint 0 errors/120 inherited warnings PASS. Actual hardware/IME/device intentionally not tested, no main/production.
