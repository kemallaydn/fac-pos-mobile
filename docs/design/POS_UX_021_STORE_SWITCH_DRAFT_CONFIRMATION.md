# POS-UX-021 | Mağaza seçiminde geçici sepeti koruma

Refs #164 modern Kasa and #90 guarded basket clearing; narrow source-only partial, physical device acceptance OPEN.

## Defect
PosSessionPanel previously invoked onSelect even for the already checked store. PosAppShell always reset the volatile, unpriced basket and undo history on every onSelect; the same radio tap silently erased locally entered identities. Switching to a *different* authorized store also discarded the basket without the deliberate warning already used for manual logout.

## Safe behavior
Selecting the already checked merchant/store IDs is idempotent in the session panel, and the app shell independently ignores duplicate same-ID callbacks. With an empty identity basket, switching to another server-authorized store remains immediate. With nonempty draft, a different target requires an accessible, explicit cancel/confirm warning. The target name and the current selected label are derived from the verified server session context, never from user-supplied selection labels.

Confirmation is bound to the exact current session object, original merchant/store IDs, still-nonempty identity basket and target merchant/store IDs reselected against the current server context. The intent is consumed synchronously so a second stale native press cannot select twice. A real confirmed store switch still clears the volatile basket and undo history and invalidates terminal scope as before. Forced token expiry and manual logout remain independent and always revoke scope. These are identity-only drafts; the warning does not assert sale, financial provider, HOLD or fiscal status.

React TestRenderer light/dark tests cover checked radio idempotency, server label rendering, destructive warning and cancel, successful confirmation once despite duplicate presses, old session/basket invalidation, and shell basket plus undo surviving duplicate callback. Both exact-head JavaScript and source contracts CI must pass before merge. Real Android device touch, TalkBack/200% font, physical scanner, staging/PSP/fiscal tests NOT RUN.