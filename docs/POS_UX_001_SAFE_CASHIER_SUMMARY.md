# POS-UX-001 | Safe modern cashier summary (source-only)

Related issue: [#165](https://github.com/kemallaydn/fac-pos-mobile/issues/165). Extends LEG-029, LEG-030, LEG-130, LEG-131 **without completing them**. Legacy source: [mobile-sales-new](https://github.com/kemallaydn/mobile-sales-new/blob/6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/SalesMain/Small/index.js). Design reference: [modern cashier brief](design/MODERN_CASHIER_BRIEF.md).

## Delivery

- The already existing catalog/identity basket remains the only list. `operations` navigation ID and catalog session/terminal scope are preserved. Visible title becomes `Kasa`.
- An accessible overview presents only the **number of distinct lines** and **integer total quantities**, derived from trusted in-memory `CatalogDraftLine` identity records. The overview is before catalog on a phone and is a 260dp right rail beside catalog on tablets. No duplicate catalog handler is mounted.
- The overview always explicitly says **amount unavailable** and **payment unavailable**; its payment button is disabled and has no `onPress`, no network/SDK/journal code.
- Existing re-login / store change / session expiry resets still own the basket. The overview cannot assert terminal or payment readiness.
- Jest covers line/quantity display and permanently disabled payment on phone/tablet, dark/light and no-scope modes. Existing full JS/source checks remain a separate CI gate.

## Deliberately not done

A certified payment, price/stock/tax quote, multi-tender checkout, actual receipt, fiscal operation, native hardware test, Android process-death or signed production release. The current `CatalogPanel` remains the source of scoped catalog lookup; modern 3-column category browsing will be delivered after a published authoritative catalog contract. The action remains nonoperational until external approval.
