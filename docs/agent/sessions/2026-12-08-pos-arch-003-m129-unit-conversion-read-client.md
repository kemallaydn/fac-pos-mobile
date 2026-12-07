# POS-ARCH-003 M1.29 | Optional read-only merchant unverified rational candidate client

STARTED 2026-12-08 UTC. ChatGPT connected GitHub editor. No local worktree/Node/Android.
Repo kemallaydn/fac-pos-mobile; branch feat/pos-arch-003-m129-unverified-conversion-read-client, mobile main e5440c79899bb5c3429cb9d5b46915746210ddfd, open mobile PRs 0.
Backend main ea8a5da90b64f7046594445e41f68d3809f52572; pending backend PR #251 current head 60a4b504f3b947f0d604a638914eac3addd0eb7f, full Java25/Postgres16 CI #47922494091 IN_PROGRESS; backend B1.26 must be green and merged BEFORE mobile squash. Linked backend #178/mobile #327 epics stay open. Official issuer/legal #207 stays open.

Scope: typed explicit optional `listInternalUnitConversionProposals` and `getInternalUnitConversionProposal` in PosApiClient for pending backend #251 read-only default-OFF GET root and /{id}. Merchant+store and pagination/ID strictly checked, bearer/no-store, exact DTO 8 fields and decimal-string positive canonical rational numerator/denominator (1..1e12), no JS Number conversion. Unknown keys, price, approved unit, active stock/sale/tax/payment, foreign tenant, invalid ratio/IDs, status != PROPOSED_UNVERIFIED fail closed. No fallback, auto retry, Kasa UI, quantity conversion, mutations, feature flag activation, source/ERP/PMS route. Tests actual client via Jest and Node24 synthetic transport contracts, without any real merchant data.
Local Node/TS/ESLint/Jest/Android/staging/device NOT RUN. Both mobile exact-head JS/TypeScript/ESLint/Jest/HTTPS and Source Contracts completed SUCCESS required in addition to backend dependency and fresh mergeability; no early merge.
NEXT implement typed HTTP decoding, tests, docs/PR then inspect exact head CI.
