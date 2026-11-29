# LEG-028 | Modern Kasa header: identity list status without a fabricated sale

**Linked issue:** [Mobile LEG-028 #92](https://github.com/kemallaydn/fac-pos-mobile/issues/92) remains OPEN. This is a **partial source UI status improvement**, not a complete sale-lifecycle/transaction-identity implementation.

## Legacy source evidence (OBSERVED)

Pinned read-only `mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/SalesMainHeader.js`:
- Renders a `Header` titled **SATIŞ**; a right cart icon displays a badge with `cartReducer.totalItems.length` when nonempty. The icon calls `basketHandler(true)`. That is a *legacy cart state count*, not a server-issued unique sale number or a verified financial document.
- Left/back action navigates Home. For `otp.params.isConfirmed` refund path it can invoke `releaseRefund()`, then `cleanAll()`, `cleanLog()`, `clean()`. This is unverified source behavior that must NOT be copied to a new POS, because a financial release could be repeated, lost or unauthorized without signed provider/transaction evidence.

## Modern source truth and gap

- `PosAppShell` Kasa route already displays the heading `Kasa`, an existing volatile `basketHistoryReducer` with barcode/stockCode/description/quantity, a read-only `CashierOverview` on tablet and `CashierHandheldDock` with counts on phone. Money and payment remain always unavailable.
- The current session/store scope is verified by existing `cashierScoped` rules; the in-memory basket may still contain prior identities while scope changes, but its contents must never be exposed outside the authorized store.
- An identity list can have been restored from a separately saved backend draft. **Basket nonemptiness cannot truthfully assert server persistence, an authoritative sale ID, fiscal receipt, HOLD, paid status, or a genuine unsaved/saved flag**. The UX must not claim those.

## Bounded source implementation

- New `CashierIdentityDraftStatusHeader`, one shared component rendered at the top of `CashierWorkspace` for handset and tablet. It consumes the *same existing* `lines` and `scoped`; there is no new basket state, UUID, API call, persistence or payment affordance.
- `identityListStatus` selects **OTURUM GEREKLİ** for unscoped even when old memory holds product lines; **BOŞ ÜRÜN LİSTESİ** when scoped and empty; **GEÇİCİ ÜRÜN LİSTESİ** when scoped and nonempty. Details explicitly say server persistence is unverified, not that a restored draft was definitely never saved.
- Every state reads **Satış başlatılmadı · Ödeme kapalı**. The header displays no barcode, stockCode, customer, user ID, token, amount, payment method, journal/transaction ID or fake approved result. It has no action/press handler. Count remains in the existing CashierOverview/HandheldDock; there is no new duplicate count/testID or second disabled payment button.
- The shared `CashierWorkspace` retains existing `cashier-workspace` columns and responsive mode; an outer React fragment mounts the status header once above the columns. The cashier shortcut, recent products, fixed bottom phone dock and tablet summary are not changed.
- Tests `__tests__/Leg028CashierDraftStatusHeader.test.tsx` cover pure status matrix, both themes, scoped/unscoped privacy, scope changes, empty/nonempty updates, absence of any sale ID, and exactly one status strip in both phone/tablet while preserving existing disabled money count.

## Exact CI and acceptance

- Require both **exact current PR HEAD** `POS Mobile JavaScript baseline verification` (TypeScript/ESLint/Jest/isolated HTTPS) and `POS Mobile source contracts` completed SUCCESS plus mergeable PR before squash. GitHub source connector did not run local Android/Node tests itself.
- Still NOT RUN: real phone/tablet/TalkBack 200% and 360–1280dp screenshot QA; authenticated staging saved-draft/recovery vs in-memory basket; authoritative backend UUID, transaction status, actor rights, signed provider confirmations; sale/refund/void/PMS price/VAT/receipt/PSP/TMS/fiscal and security reconciliation. Keep issue #92 OPEN, canonical **LEG-028 P means partial source identity UI only**, NOT a safe financial sale lifecycle.
