# FAC POS | Issue-driven AI engineering, design and acceptance workflow

**Canonical cross-repo execution procedure.** Owner: mobile for design and UI, backend for server contracts and financial authority. Supersedes informal conversation decisions; it does **not** override either repository's security/architecture rules or real GitHub state.

## 0. Start each session with evidence, not assumptions

- Inspect BOTH repositories' `AGENTS.md`, `AI_HANDOFF.md`, `ARCHITECTURE.md`, `IMPLEMENTATION_PLAN.md` and `PROJECT_STATUS.md` plus latest code, issues, PRs and workflow runs.
- Read the pinned legacy source for the exact `LEG-###` behavior. Preserve branch conditions, menu role gates, error and timing paths, no-op/disabled logic, Small/Tablet variations; **OBSERVED** source is not an approved provider contract.
- Distinguish **existing working source**, **CI-verified source**, **staging-verified behavior**, **physical-device validated behavior** and **provider/fiscal acceptance**. Do not collapse these into one DONE label.
- Audit repository truth before writing status documentation; older PR references/checklists may be historical.
- Select an issue with safe prerequisites. Never open 145 empty PRs; the 145 atomic issues and other POS issues are the backlog, PRs are short-lived deliveries.

## 1. Four simultaneous tracks and their ordering

| Track | Owner | What to deliver | Exit evidence |
| --- | --- | --- | --- |
| T1 Design system | Mobile | semantic tokens, accessible primitives, responsive layouts, scanner/input, status/HOLD states | RN component tests, phone/tablet examples, UI QA |
| T2 Reference cashier | Mobile + Backend contracts | market-priority handheld/tablet Kasa, catalog/basket view, exact safe status presentation | screenshots, state matrix, scope validation, never fabricated prices |
| T3 LEG migration | per matrix Owner M/B | each of 145 atomic legacy behaviors linked to code, issue, API/SDK contract, test and error paths | source fixtures, PR/CI, gate checklist |
| T4 Integration acceptance | backend/provider + user/device operator | certified PMS/PSP/TMS/fiscal/scanner/scale/printer, staging and restart checks | real approved contract, sanitized evidence, device and sign-off |

T1 and safe parts of T2/T3 may run in parallel. A screen is **never considered functional** merely because a design mock, placeholder or domain helper compiled. T4 is a separate release prerequisite, not a checkbox to bypass.

## 2. One issue -> one or more small PRs -> acceptance

### Issue selection

1. Locate `LEG-###` in `docs/legacy-parity/FEATURE_MATRIX.md` and its linked GitHub Issue. For extra modernization issues use a unique `POS-UX-###`, `POS-MOB-###`, `POS-BE-###`, `POS-INT-###` or the existing issue's ID; **reuse, do not duplicate**.
2. Write scope, owner repository, source path and frozen commit, user-visible outcome, prerequisites, explicitly excluded financial behavior, backend request/response or vendor status, and blocked evidence.
3. Define acceptance for good/empty/loading/denied/expired/offline/timeout/UNKNOWN/duplicate/cancel/back/restart and roles/store changes as relevant.
4. If source is ambiguous or provider evidence missing, record `NEEDS CHARACTERIZATION` or `BLOCKED` and build only safe read-only/UI/domain foundations. Do not silently invent values.

### Per-PR execution

1. Capture `main` SHA + exact source and test baseline. Make one small branch tied to the issue; split backend/mobile independently if contracts can be stabilized first.
2. Author **source characterization tests**, typed DTO validation, scope/role negative tests and state-machine/recovery tests before risky refactors.
3. Implement domain rules and API boundary before screen wiring as dependencies require; UI uses design primitives, does not call financial SDK or persist raw provider statuses.
4. Keep existing API endpoints and UI testIDs stable or provide a migration and explicit tests. Preserve source order, quantity semantics and price-line identity where applicable.
5. Run repo-appropriate static/unit/integration checks, then exact-head GitHub CI. Include Android compilation and process-death/device checks **only when actually performed**.
6. Update `PROJECT_STATUS.md`, module contract/design note and `FEATURE_MATRIX.md` **with evidence-based state**, not unchecked wishful progress. Never mark blocked provider as delivered from model-only code.
7. Open PR with `Refs #issue` for partial tasks; `Closes #issue` only if all verified acceptance conditions are met. Cross-link companion backend/mobile PRs.
8. Review diff, security and backward compatibility. Merge only after all required workflows for the **same head SHA** finish SUCCESS, with no code-review blocker. On missing/queued/failure/conflict: fix/re-run and **do not merge**.
9. After merge, confirm main commit, update issue with actual outcomes and remaining gates. Close only complete issues; follow-up dependency creates a separate issue if appropriate.

### Recommended parallelism

Maintain **3–5 independent PRs max** when useful, on separate branches. Queue new independent work while CI runs. Never merge stacked/overlapping file changes blindly or use CI on a stale SHA. Avoid a PR for each class; group only truly inseparable changes with evidence.

## 3. Example dependency map

| Legacy group | Frontend | Server source of truth | Gate before functional acceptance |
| --- | --- | --- | --- |
| LEG-001..008 | sign-in and verified store/terminal scope | identity + POS merchant/store/terminal authorization | real login/role/staging, device trust |
| LEG-009..020 | scanner/catalog/weight/price lookup | approved PMS catalog, quantity and stock semantics | provider fixtures, scanner and scale |
| LEG-021..036 | basket/quote/totals | canonical priced quote, stock, tax, discounts and sale-line identity | authoritative price/stock/tax, signed issuer |
| LEG-043..062 | payment/receipt | independent durable payment, sale, fiscal and receipt states | approved PSP/TMS/fiscal contracts, unknown recovery, devices |
| Remaining groups | customer, refunds, loyalty, reports, devices and more | server policies and provider adapters | per `FEATURE_MATRIX` / `DELIVERY_RUNBOOK` |

These ranges illustrate dependencies, **not** complete acceptance grouping: always use the precise 145-row inventory, not just this table.

## 4. Test and acceptance evidence

- **Mobile source:** TypeScript, lint, Jest/source and HTTPS contract tests; native debug build for changed Android code; negative tests for authorization and stale async responses; screenshots at handheld ~360–480dp and tablet ~768–1280dp; light/dark, 200% text and TalkBack checks.
- **Backend source:** Java 25 + Spring Boot 4.1.2, PostgreSQL 16 Testcontainers, Flyway validation, authorization/scope/DTO, contract and idempotency tests, CI with verified exact head.
- **Staging:** real authenticated scope, CA trust, provider sandbox with sanitized approved request/response and 401/403/409/timeout/pending/duplicate/expired cases. SAMPLE fixtures do not qualify.
- **Device:** record model, firmware/SDK version, Android build, scanner Enter behavior, scale units, terminal/printer outcomes, abrupt process death, reconnect/restart and evidence owner. If tests are performed by the user, list them as **PENDING USER DEVICE TEST** until results arrive.
- **Security/release:** permission and merchant/store/terminal boundaries, loss of authentication, PII/log masking, idempotency, unknown payment status and reconciliation, fiscal and irreversible-operation approvals. A successful CI run does not enable production.

## 5. Status vocabulary and issue-close rule

Legacy matrix `P` = partial/foundation; `N` = not evidenced/delivered; `B` = external blocker. Do not rewrite these into DONE just because a PR merged. Runbook delivery levels: `SOURCE_VERIFIED` -> `E2E_VERIFIED` -> `ACCEPTED` only with attached relevant proof; external `BLOCKED` can persist. Report actual work separately in PR comments and `PROJECT_STATUS.md`. UI approval alone cannot close a payment or provider-backed LEG issue.

## 6. Ready-to-use PR description template

~~~markdown
## Scope
Refs #<issue>; LEG-### / POS-...; mobile/backend companion <link>
## Legacy trace
Frozen repo SHA, exact file/caller/branch, observed vs proposed behavior
## Delivered
Code/UI paths and visible behavior; phone/tablet states if relevant
## Exclusions and flags
Price/stock/PSP/fiscal/hardware assumptions, disabled capabilities
## Tests and evidence
Local command/result or NOT RUN; exact-head SHA + GitHub run ID/result
## Acceptance
SOURCE / E2E / DEVICE / PROVIDER / SECURITY statuses with proof or BLOCKED
## Follow-up
Remaining gates; status/matrix update; issue remains open if partial
~~~

## 7. Mandatory stop conditions

Do **not** infer retail price from barcode identity, treat HTTP 200 as payment confirmation, render a successful receipt without authoritative issuance, retry a financial POST after lost reply, reactivate a revoked terminal, replay stale session/store data or treat a UX animation as transaction success. Financial/provider flags remain default-off until verified contracts and explicit release approval. Never use secrets or production customer data as fixtures.

## Related canonical sources

[Mobile handoff](../AI_HANDOFF.md) · [Mobile architecture plan](architecture/MOBILE_ARCHITECTURE_EVOLUTION.md) · [Design plan](design/RETAIL_POS_DESIGN_SYSTEM_PLAN.md) · [Legacy playbook](legacy-parity/LEGACY_FEATURE_EXECUTION_PLAYBOOK.md) · [Legacy delivery runbook](legacy-parity/DELIVERY_RUNBOOK.md) · [Backend handoff](https://github.com/kemallaydn/fac-pos-backend/blob/main/AI_HANDOFF.md).

