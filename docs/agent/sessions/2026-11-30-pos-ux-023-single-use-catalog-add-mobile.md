# POS-UX-023 | Manual FOUND catalog add is single-use

State: STARTED (2026-11-30T10:02:03.679Z); tool: ChatGPT GitHub connector; issue #243; branch `fix/pos-ux-023-single-use-catalog-add`; mobile main `b8ad76eb2e8440cd3ebf0856ec30ab44f1c454ae`; backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`. Open mobile PRs 0 at start, merge main post-CI both SUCCESS. Refs #90/#157/#160.

Observed source: `CatalogPanel` manual `catalog-add-button` closure executes `onAdd(shownFound)` before React commits `setFound(null)`. Old callback can run twice and append quantity twice. Quick scan Enter has a distinct synchronous in-flight guard; manual add lacks one. Plan: synchronous per-scoped-FOUND ref guarding the exact render; clear only on failed `onAdd`; provide React/Jest double/stale tests plus status entry. Source only, no backend, price, stock, tax, payment, PSP/fiscal/native integration. Real Android/scanner/TalkBack/%200 font/staging NOT RUN. Local Node runner NOT RUN, GitHub exact-head checks required.

## DURING | 2026-11-30T10:02:40.373Z | IN_PROGRESS
- Source commit `c58c3c398489b0fc84cfa2250122abc257b3b9e4` guards `catalog-add-button` using exact current found reference and synchronous consumed token. Host failure clears consumed token for retry; no financial changes.
- Test commit `5fcc0a7d3a4482e64dd14dee44502988ddbc910f` adds React Jest double press, stale callback after second lookup, light/dark and thrown onAdd retry.
- PROJECT_STATUS updated in `7000e95315890c0a17d634e064eeba40171e0e7c`; local JS tests NOT RUN; next exact-head GitHub checks before any merge. Real hardware acceptance NOT RUN.
