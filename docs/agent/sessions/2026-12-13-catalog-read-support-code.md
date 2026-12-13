# LEG-139 #161 | Kasa scoped read support code

## STARTED | 2026-12-13 UTC

Connected GitHub editor; no local checkout. Mobile main `61358d1d1a4575bbf13dfa2f48d1d0debc59a8ef` JS 2048/2048 and source SUCCESS. Backend main `7640f9e4`; #297 integration running, #299/#300 retrying failed CI (Docker socket failure confirmed for #300, unavailable log for #299). Frozen Home/Small/index.js registers NetInfo; #426 implements scoped server UUIDv4 support on Fiyat Gör. Kasa CatalogPanel still reports eligible terminal and identity read failures without the diagnostic code. Extend with same strict PosApiFailure diagnosticRequestId and current request version/terminal epoch checks; clear on new read, edits, mode, terminal or scope changes. No additional network, storage, logging, API/financial authority or provider/device behavior. Author Jest regressions for valid/error/clearing and stale responses. Full local JS/device/staging NOT RUN; exact-head JS and Source Contracts required.
