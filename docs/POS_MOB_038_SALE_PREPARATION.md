# POS-MOB-038 | Durable local sale preparation (dormant)

## Lifecycle

Application coordinator IDLE -> CHECKING -> PREPARED or BLOCKED. Preflight requires unexpired actor/store context, fresh authenticated context and eligible terminal on the same canonical HTTPS origin, and an EMPTY device-wide read. Read-only preflight failures can return to IDLE; blocked/unavailable journal and every ambiguous native write permanently block this coordinator instance. Scope validity is rechecked after each await; a write that finishes after logout is not published to the new session. There is no automatic retry. The device-wide SQL slot and insert triggers remain the actual cross-instance duplicate guard; the volatile EMPTY signal alone is not enough.

## Native boundary

Shared canonical origin/actor/merchant/store/terminal factory hashes origin in Kotlin. `LocalSalePreparation` calls existing transactional native UUID preparation then rereads exact PREPARED metadata. Only after commit and matching readback can the UUID be returned. No credentials, amount, provider or fiscal payload. No schema change, no new native mutation bridge, no registered production caller, no clearing old rows. Existing read-only module uses the same scope factory. The coordinator's injected preparation port is exercised by tests, not wired to production. A server-authorized release/reconciliation contract, certified provider and genuine terminal attestation are prerequisites to exposing this operation on real devices; currently even PREPARED rows block indefinitely. PREPARED is metadata, not authorization or completed sale. No provider dispatch or financial state transition is implemented.

## Evidence and next step

Ten Jest cases and two additional SQLite/source checks staged. CI, Android compilation, on-device persistence/process death and backend E2E remain open. Next: authenticated resolution/retention design and a certified device admission boundary before activating preparation or dispatch. Legacy repository untouched.
