# FAC POS | Legacy feature-to-new-POS execution playbook

**Intent:** Every one of the [145 atomic LEG behaviors](FEATURE_MATRIX.md) from pinned read-only `kemallaydn/mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718` must have a verified, secure corresponding capability in new FAC POS Mobile/Backend, **or an explicitly documented external blocker**. See [observed behavior and contracts](BEHAVIOR_AND_CONTRACTS.md), [route/modal index](ROUTE_MODAL_SOURCE_INDEX.md) and [existing delivery runbook](DELIVERY_RUNBOOK.md).

## How to handle one LEG issue

1. **Identify:** Choose `LEG-###` row and owner M/B, locate existing GitHub Issue (avoid duplicate tickets), read exact source path and all its call sites at the pinned commit.
2. **Characterize:** Record trigger, actor/role, store/terminal scope, required settings/flags, input, output, error codes, timeout/offline, cancellations/retries, dead/disabled branches, Small/Tablet differences, native bridge and subsequent transaction effects. Capture sanitized positive/negative/unknown fixtures.
3. **Design:** Map the behavior to a new screen or use case, list testable states and interaction flow; include phone/tablet layout, focus/Enter/accessibility and what user will *not* be allowed to do without backend proof.
4. **Contract:** Identify backend endpoint and versioned DTO, authorization gate, origin, tenant/store/terminal, money/quantity/tax units and financial transaction transitions. Label evidence `OBSERVED`, `MOCK`, `PROPOSED`, `VERIFIED` or `OPEN`. Do not treat legacy source as server authority.
5. **Implement:** Small feature-first PR(s); reuse shared UI and typed application/domain rules. Keep PMS/vendor boundaries in backend/native adapters with disabled flags pending approved external evidence.
6. **Verify:** Unit/contract/negative tests, exact-head CI, both layouts if UI, authenticated staging if integrated, device/scale/scanner/printer if native, provider/fiscal signoff if financial.
7. **Update:** Link LEG Issue, source hash/path, code/PRs, test run IDs and **remaining gates**. Advance matrix/source readiness only as supported. **Do not close the parent Issue on a partial adapter or mathematically correct helper.**

## Reusable issue body / acceptance record

~~~markdown
### Legacy identity
LEG-### | Owner M/B | 2026-11-28 pinned reference | source path + caller
### User journey
Entry conditions, authorized role, scope, main action, cancel/back/error/restart
### Observed behavior vs target policy
OBSERVED exact branches; proposed security correction; unresolved/disabled branches
### Proposed UI
Handheld/tablet; default/empty/loading/denied/error/offline/UNKNOWN/HOLD;
focus, keyboard/Enter, touch targets, TalkBack, color contrast
### Contract and dependencies
New mobile feature, backend API/DTO/authorization; native vendor adapter;
money/tax/stock/scale units, idempotency/receipt expectations
### Verification plan
Source fixture; unit + integration; exact-head CI; staging; device; legal/provider signoff
### Current status
Matrix P/N/B; source_verified? E2E_verified? accepted? blocked why?
### Evidence and follow-up
Links to PRs/commits/runs/screenshots; remaining gates and owner
~~~

## Multi-PR linking without premature closure

- An issue is the **acceptance contract**, not the code branch. One issue can require separate backend contract and mobile screen PRs; issue text and PR bodies cross-link both. Dependencies get their own narrow issues when necessary.
- `Refs #N` means a bounded partial increment. `Closes #N` is allowed **only when** the issue's user-visible behavior, negative cases and applicable provider/device/staging/release proof are complete.
- Keep the legacy `FEATURE_MATRIX.md` in sync **only after evidence**. `P` does NOT mean production ready; `N` does NOT prove no earlier source file exists; `B` means a true external gate is unmet. The more detailed runbook acceptance states are recorded separately.
- CI success proves compilation/tests for a concrete SHA only. Device, provider, money, fiscal, operational and user acceptance require other evidence.

## Suggested dependency grouping, not a parallel-PR explosion

| Batch | Example work | Blocking authority |
| --- | --- | --- |
| A UX + session | login, store/terminal scope, scanner input, read-only catalog/price lookup, basket controls, shared design primitives | verified actor/store/terminal for lookup |
| B quote | item units and scale semantics, priced sale lines, stock availability, promotion/tax and canonical quote | approved PMS/stock/tax and issuer |
| C payment | cash/card/other tender UI, provider status, durable journal, unknown/HOLD, TMS, fiscal receipt | PSP/TMS/fiscal approval and native certification |
| D after sale | refunds, reports, Z closure, customer/KVKK, e-archive, receipt delivery | original payment/fiscal evidence, role and approval |
| E extended | gifts/loyalty, Hopi/Promni/TomPay, collections and vendors | each vendor contract, privacy and SDK |

Work on **3–5 independent small PRs** when safe. A pending provider contract does not block unrelated Design System, navigation, security/read-only UX or source characterization.

## Known hazards discovered in legacy source

- Legacy `getItem` can return synthetic success with null barcode/stock code; normalize FOUND/NOT_FOUND/UNKNOWN strictly.
- `stockPriceNo` and HOPI list-7 selection are observed old client priority only, not a verified price authority; absent price is not a free product.
- `unitMultiplier`/`unitDivisor` assignment expressions are suspicious/buggy; do not copy them. Current exact rational helpers are research boundaries, not vendor scale calibration.
- One barcode can correspond to multiple **distinct priced sale lines** with different tax/discount/evidence. Do not conflate a deduplicated catalog listing or unpriced draft with a final canonical quote.
- Old payment code contains provider/status discrepancies and uncertain retry behavior. **Never automatically resend a charge** after timeout. Bank authorization, sale posting, fiscal issuance and printing are independently evidenced states.

## Feature readiness decision

A LEG item is **ACCEPTED** only if required scope and role tests, its source-observed user journey (or documented corrected security behavior), responsive UI and accessibility, backend integration, negative/rollback/restart handling, staging/device/provider/fiscal evidence as applicable, and business signoff are recorded. A design-only or source-only slice remains partial. No synthetic test result, live price, or simulated printer success may be presented as real acceptance.

For detailed PR flow and release gates see [AI delivery workflow](../AI_DELIVERY_WORKFLOW.md). If an issue requires information that cannot safely be inferred, mark `BLOCKED` with the exact evidence needed and continue another issue.

