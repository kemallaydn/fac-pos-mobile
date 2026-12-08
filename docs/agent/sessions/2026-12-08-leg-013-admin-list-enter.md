# FAC POS Mobile | LEG-013 administrative identity list keyboard search

State: PAUSED_CI
Date: 2026-12-08 UTC
Repo: kemallaydn/fac-pos-mobile
Branch: feat/leg-013-admin-list-enter-search-20261208
Base mobile main: 1ca7da9fc35a53e4def6a3fff319db315798794b
Refs mobile #79, #327, backend #178.

Goal: Allow OWNER/MANAGER keyboard Enter to explicitly submit the existing read-only internal product identity list query. Reuse the existing scope/role, stale async response, in-flight deduplication and page reset checks. Add React Native Jest regressions for light/dark, repeated Enter and edits during pending requests. No automatic requests on typing, and no price, stock, cart, tax, payment, production or release authority.

Local RN CLI Android/device/Jest NOT RUN. Exact PR-head TypeScript/ESLint/Jest and Source Contracts CI must complete SUCCESS before SHA-locked squash.

Next: source and test updates, durable status, PR, exact-head CI.

## Implemented
- InternalCatalogListPanel TextInput returnKeyType search and onSubmitEditing forwarded to existing bounded load(false), no new endpoint or automatic typing requests.
- Jest light/dark, pending duplicate Enter, stale response after query edit, and cashier scope revocation.
- PROJECT_STATUS updated. No financial or production feature activation.

## Verification
Local JS/Jest, Android/real hardware/staging NOT RUN. PR exact HEAD JavaScript and source-contract CI pending; merge only on both SUCCESS and no conflict.
