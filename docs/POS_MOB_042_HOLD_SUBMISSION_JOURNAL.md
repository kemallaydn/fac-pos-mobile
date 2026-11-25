# POS-MOB-042 — dormant HOLD submission identity

Backend #87 / POS-BE-061 contract. The typed transport accepts a pre-existing request UUID, exact case/evidence scope, and a verified bearer. It performs one POST without body or automatic retry. Its receipt is local submission metadata, not a financial outcome.

The independent Android SQLite V1 journal stores only SHA-256 origin binding, actor/merchant/store/terminal/sale/case/evidence/request UUIDs and UNRESOLVED/OBSERVED. Native UUID is generated and committed before any possible future POST; one unresolved obligation per origin/actor/merchant/store; same evidence cannot be prepared twice by that actor. Exact readback follows commit. No raw URL, credential, money, provider reference or payment payload. No replacement, delete or destructive migration. Foreign scope cannot read or observe the original. A future independently verified authenticated exact GET with ownRequest=true and matching evidence must precede observation. A missing row, timeout, 409 or POST receipt is insufficient. OBSERVED means request existence only, never sale release.

No bridge or UI wiring, actual POST caller, approved scope factory, native build, device restart test or staging integration yet. Do not enable submission until those gates and a no-auto-retry coordinator are independently verified. The journal is not a tamper-proof authorization boundary.

Node and Python regression suites added; exact-head CI pending. No APK, provider call or deployment.
