# POS-MOB | Quick-scan scope reset
State: STARTED / 2026-11-29
Main at START: dcc834d40bcf011fc4cda4acad1e0df858c3c49d
Branch: fix/pos-mob-quickscan-scope-reset
Refs: LEG-134 #157, LEG-010 #78, market Kasa #164. Not closing device acceptance.

## Risk
After #229, CatalogPanel scope invalidation clears barcode/filter and selected terminal, but keeps quickScan=true when a previously authorized operator switches session/store/API. A new operator selecting a new eligible terminal could inherit auto-add behavior that normally defaults OFF.

## Bounded fix
Reset quickScan=false on current session/store/baseURL invalidation alongside existing transient input cleanup; preserve mode during normal renders and barcode/quantity changes. Add light/dark regression to Leg134ScannerRefocus for logout/relogin and explicit re-enabling in the new authorized session. No payment or backend change.

## Gates
Both exact-head POS Mobile JS baseline and source contracts must be completed SUCCESS before squash merge. No physical Android scanner, Enter, TalkBack or provider test performed. Issues remain open.

## DURING / CI gate
- Source: reset quickScan to false on CatalogPanel's existing auth/store/baseURL invalidation effect, exactly alongside barcode/filter clearing. Test: light/dark authorized quick mode ON, logout, restore, no inherited checked state, reselect server terminal, explicit ON works. No HTTP/basket/provider/money behavior changed; real device NOT RUN.
