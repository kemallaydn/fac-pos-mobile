# POS-REF-001 | Shared read-only eligible terminal choices

Refs [technical debt issue #177](https://github.com/kemallaydn/fac-pos-mobile/issues/177), earlier shared [eligible terminal loader](../POS_REF_003_ELIGIBLE_TERMINAL_USE_CASE.md), and [market cashier design epic #164](https://github.com/kemallaydn/fac-pos-mobile/issues/164).

## Before

`CatalogPanel.tsx` and `PriceLookupPanel.tsx` had separate JSX terminal radio lists with identical test and accessibility semantics. Both already used the injected `createEligibleTerminalLoader` and resolved a server-authorized store plus eligible terminal list. Each has independent local state, request-version guards and allowed/denied conditions.

## After: small reusable view, no new authority

- `src/features/terminal/EligibleTerminalChoices.tsx` renders only the **already server-returned** `EligiblePosTerminal[]` passed by its caller. No direct SDK/HTTP call, credential access, backend claim or local free-text ID field.
- It exposes a `catalog` or `price-lookup` visual variant to preserve each prior layout's spacing while sharing role `radio`, selected state, screen-reader label `Terminal ${code}`, selected suffix ` · SEÇİLİ` and minimum 56dp controls.
- `CatalogPanel.tsx` still chooses through `chooseTerminal`, which validates `sessionHasValidScope`, verified store and `terminalIsEligible` for the current returned list and cancels old lookups. `catalog-terminal-choices` and each `catalog-terminal-choice-*` native testID stay unchanged.
- `PriceLookupPanel.tsx` still decides through its own `chooseTerminal` with `scopeMatches`, signed-in session and `terminalIsEligible`. `price-lookup-terminals` and each `price-lookup-terminal-*` testID stay unchanged.
- Empty/denied lists remain hidden by the **caller**. A listed ID does **not** prove the operator possesses or activated the physical terminal. Financial payment, quote and fiscal actions remain disabled.

## Source and acceptance matrix

| Requirement | Evidence/gate |
| --- | --- |
| Shared testIDs, two named variants, theme, selected radio label and 56dp | New `__tests__/EligibleTerminalChoices.test.tsx` |
| Empty trusted list never renders a forged local terminal choice | New `__tests__/EligibleTerminalChoices.test.tsx` |
| Existing authorized Kasa selection, scanner and duplicate guard | Existing `__tests__/CatalogTerminalPicker.test.tsx` and App suites |
| Existing Fiyat Gör selected scope, stale/out-of-order GET responses, store switching | Existing `__tests__/PriceLookupPanel.test.tsx` and app suites |
| TypeScript, ESLint, Jest, HTTP/source contracts | **Exact-head GitHub Actions SUCCESS required**; record run IDs in PR |
| Real Android phone/tablet, accessible TalkBack/200% text, terminal physical link/firmware | **NOT RUN** |
| PSP/TMS/PMS canonical pricing/stock/VAT, payment/receipt/fiscal certification | **NOT RUN, NOT ENABLED** |

This is an incremental view-only step toward #177, not completion of its shared React state/orchestration scope or device acceptance. Parent #177 and Kasa epic #164 should stay OPEN. The POS-REF-001 number is reused deliberately, not a new atomic parity completion.


## POS-REF-001 second source slice | shared terminal epoch and candidate state (2026-11-30)

- Prior #181 implements an injected, fail-closed read-only terminal list loader. Prior #203 provides shared light/dark 56dp terminal selection visuals. This slice adds `useTerminalScopeIdentity` + `useEligibleTerminalState`, a **shared React candidate-list application state** used by both `CatalogPanel` and `PriceLookupPanel`.
- A scope identity is **new** on each exact current `baseUrl` / session object / server-verified merchant / store transition, even after A → B → A. Unlike equality of URL strings, that identity cannot accidentally authorize a retained native handler from an earlier render. Unmount prevents further mutation.
- A successful terminal list becomes a unique immutable candidate snapshot tied to that scope. `clear()` invalidates the snapshot **synchronously** when an operator requests a refresh, before native double-tap/onPress can choose the old list. `accept()` publishes only the current scope's list. `canSelect(candidate)` requires the exact current snapshot plus `terminalIsEligible` membership by ID/code. A previously returned terminal candidate is not a physically connected/financially authorized terminal.
- Both screens hide previous-origin candidate lists **during render**, before cleanup effects run, reject old A-B-A fetch/choice and old list-after-refresh callbacks, and keep loaded scope separate from the actual barcode/identity lookup and from payment authority. Catalog retains its **explicit nonempty basket-clear confirmation** and scanner-first Enter/quick scan behavior; Price Lookup remains a separate **identity-only** view. Existing testIDs and disabled money controls unchanged.
- New light/dark React Test Renderer regressions in `__tests__/CatalogTerminalPicker.test.tsx` and `__tests__/PriceLookupPanel.test.tsx` verify A-B-A, old native load/choice, refetched identical terminal ID not reactivating old callback, and current valid selections. Existing `tests/eligible-terminal-usecase.test.mjs`, `__tests__/EligibleTerminalChoices.test.tsx`, full catalog, Price Lookup, app and HTTPS/source contracts also remain mandatory.
- **Acceptance limits:** No backend API changes, no terminal SDK, no PSP/TMS, payment, price, stock, KDV, fiscal receipt, native scanning or persistence. Real Android phone/tablet, hardware keyboard/scanner timing, TalkBack/200% font, authorized staging/provider and physical terminal binding **NOT RUN**. Parent #177 remains OPEN for complete shared orchestration/regression acceptance and device/provider sign-off. A source-only PR/green CI does not imply legacy feature parity or payment readiness.

## POS-UX-051 | Latest terminal selection intent epoch (2026-11-30)

- In the same authenticated list and store, previous terminal T1 remains listed after switching to T2. The origin/list epoch does not distinguish the native intent that selected T1. A retained T1 onSubmit/search could start a read-only HTTP query under an obsolete terminal even if its completion would be rejected.
- Shared `useTerminalSelectionEpoch(scope, terminalId, isScopeCurrent)` creates fresh identities when terminal ID or origin scope changes and revokes the previous identity synchronously on each selection or list refresh. It rejects T1->T2->T1 retained native callbacks even when the original terminal ID and eligible list are equal again.
- Catalog guards load, radio selection, barcode, quick-scan, Enter/search and child basket scope. Fiyat Gör guards load, radio selection, barcode, Enter/search and focus. Request-version and server-side authorization remain separate safeguards. Existing testIDs, 56dp visual choices, scanner-first behavior and manually enforced basket-clear confirmation stay intact.
- The initial blank→terminal choice may share a React Native event batch with the first barcode text event. The epoch guard permits **only** that text event before the next render, then retires the exception. HTTP search/Enter and radio selection are never bridged; once T1 was selected, T1→T2→T1 old handlers remain inert.
- The light/dark React tests in `__tests__/CatalogTerminalPicker.test.tsx` and `__tests__/PriceLookupPanel.test.tsx` cover revoked T1 Enter/search/radio and current T1/T2 read-only requests. TypeScript/ESLint/Jest/HTTPS + Source Contracts exact-HEAD workflow results are separate proof gates.
- This is a source-only event-scope improvement, NOT proof of physical terminal possession, scanner hardware, provider staging, payment, price/stock/KDV, SDK, fiscal/receipt, 200% font/TalkBack or Android device acceptance. Parent #177 remains OPEN.

## POS-REF-001 | Negative list response coverage (2026-12-01)

- Light/dark React tests on both Kasa and Fiyat Gör now exercise `UNAUTHORIZED`, `FORBIDDEN` and `TIMEOUT` from the injected `eligibleTerminals` client port. Each failure shows a scoped operator notice and leaves the eligible list empty, barcode search disabled, no catalog identity GET and no add action.
- On an explicit next list-load action returning server-eligible identifiers, the same authorized session can select the returned terminal and run a read-only identity lookup. There is no locally typed terminal bypass, automatic payment/checkout/retry or implied physical terminal possession.
- These are simulated client-port failures, not signed provider HTTP/staging proof. Existing timeout and error handling code is unchanged; additional tests ensure Kasa/Fiyat Gör parity. Full terminal hardware/SDK, approved staging, real scanner, TalkBack/200%-font, price/stock/KDV, receipt/PSP/fiscal acceptance NOT RUN. Parent #177 remains OPEN.

## POS-REF-001 | Terminal list error messages shared across Kasa and Fiyat Gör (2026-12-01)

- The shared `createEligibleTerminalLoader` already provides authenticated, generation-safe list retrieval and retries. Its two callers previously passed **list** errors through product lookup formatters. This conflated malformed terminal-list response/errors with missing or unpriced product identities.
- `features/terminal/terminalListErrorModel.ts` now owns a pure, sanitized presentation error model. UNAUTHORIZED/ FORBIDDEN/ TIMEOUT/ NETWORK_UNAVAILABLE/ CONFIGURATION/ INVALID_RESPONSE/ HTTP_ERROR/ unknown exceptions get terminal-context notices, never raw transport details, bearer secrets or financial statuses. Both screens use it only in the eligible-terminal list catch path; their product lookup error strings and request authorization are unchanged.
- Pure sanitizer tests and expanded light/dark component recovery matrix cover 14 cases per screen: each list failure hides candidates, disables lookup, makes no product GET, then permits only an explicit fresh eligible list GET + authorized identity-only query. Exact-current-head TS/ESLint/Jest/HTTPS and Source Contracts required for merge.
- This changes notices, **not** backend, hardware terminal trust, payment, price, stock, VAT, fiscal, native SDK, Android acceptance, scanner timing, TalkBack/200%-font or approved staging. Parent #177 stays OPEN.

## POS-UX-053 | Fresh scan required after Kasa terminal change (2026-12-01)

- Kasa previously retained the old `barcode` after trusted terminal selection changes, unlike Fiyat Gör; that text could leave a new-terminal read-only lookup enabled without another operator scan.
- On every valid choice, `CatalogPanel.chooseTerminal` now clears the barcode. Existing synchronous intent-epoch invalidation already rejects stale Enter/search/edit callbacks before the next render; initial blank-to-T1 native choice+barcode input in the same React batch remains valid.
- Light/dark regression verifies T1->T2->T1 reset, disabled search until a fresh input, old event rejection, new T2 identity-only GET and no basket addition. Existing testIDs, HTTP contract, terminal-list scope, current basket guard and default-off financial authority unchanged.
- Exact-head TS/ESLint/Jest/HTTPS + Source Contracts required; real Android/scanner/TalkBack/200%-font/approved provider staging/device pairing NOT RUN. Parent #177 stays OPEN.

## POS-UX-054 | In-place session token rotation and native-event revocation (2026-12-01)

- Even if an auth handler accidentally reuses a mutable `PosSessionSnapshot` object across a bearer rotation without a React rerender, old native callbacks and delayed catalog identity reads must not inherit the new token's authority. Comparing only `session` object identity is insufficient. `createEligibleTerminalLoader` already captured and compared the original access token at I/O completion.
- Shared `useTerminalScopeIdentity` now stores a private bearer-value snapshot in its bound scope. `isCurrent()` compares the live session bearer to that snapshot **at event time**. On a render with the changed bearer, it creates a unique new scope identity, invalidating previous terminal list/selection state and old callback closures. No network/SDK coupling or token logging is introduced.
- Catalog light/dark test checks that a deferred FOUND after in-place token change cannot add an old identity in quick-scan mode and retained native handlers cannot start another GET. Fiyat Gör light/dark test proves old delayed identity is not displayed or requested again. After a new render both views require a new server-eligible terminal list.
- A terminal list or auth token is not physical-device possession, approved pricing, stock, payment/PSP, fiscal or staging evidence. Exact current PR HEAD TS/ESLint/Jest/HTTPS & Source Contracts CI required. Real Android/scanner/200%-font/TalkBack/provider staging NOT RUN; issue #177 remains OPEN.

## POS-REF-004 | In-memory candidate array ownership (2026-12-01)

The previous `useEligibleTerminalState.accept` retained the original `items`
array and terminal object references returned by its injected read-only client.
A TypeScript `readonly` annotation restricts *TypeScript callers*, not
runtime mutations of an accepted HTTP response or a consumer's reference.
After the list is accepted, changing the original `id`/`code` or adding a
new entry could alter `terminalIsEligible` comparisons without another
server-listed terminal GET. This was a source-observed potential risk, **not**
a known hardware or production incident.

`accept` now makes an owned, shallow allowlisted copy of each terminal's
`id` and `code` and freezes both the list and its entries. As ID and code
are strings, this locks the complete selector identity. Candidate array
ordering and current scope/epoch/refresh behavior remain unchanged. Old native
handlers still cannot select a candidate from an earlier snapshot. New hook
tests explicitly mutate the originating response array and objects, and
verify no extra candidate or changed ID/code can be selected; current
valid selection and refresh still work.

This does **not** physically bind a payment terminal, validate a real
manufacturer SDK, infer stock/price/VAT or enable payments/fiscal issuance.
Parent #177 and actual scanner/device/TalkBack/200%-font/provider staging
acceptance remain OPEN/NOT RUN. Local tests at code authoring NOT RUN;
both exact-PR-head POS mobile CI workflows must be SUCCESS before merge.

## POS-UX-061 | Correct checked radio accessibility state (2026-12-03)

The shared terminal choice view already provides `accessibilityRole="radio"` on Kasa and Fiyat Gör. The previously emitted `accessibilityState={{selected}}` describes a generic selected state rather than the radio's **checked** state used by the server-authorized store selection. Both terminal variants now use `accessibilityState={{checked: selected}}`; Kasa local unpriced-basket sort radio buttons likewise report `checked`. The semantic role, accessible terminal code label, read-only server candidate membership, minimum 56dp target, existing testIDs and all onPress authority guards remain unchanged.

Four theme/variant tests verify exact checked and unchecked terminal transitions; light/dark basket sorting tests verify checked state as each sort mode changes, without mutating item identity/quantity or triggering draft/server calls. No device TalkBack/VoiceOver/200%-font test, actual terminal pairing, POS provider or money authority is claimed. See #160 and #177 (both remain OPEN).
