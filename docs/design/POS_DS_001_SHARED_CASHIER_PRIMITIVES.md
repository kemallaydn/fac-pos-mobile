# POS-DS-001 | Shared accessible cashier primitives (source slice)

Refs [issue #185](https://github.com/kemallaydn/fac-pos-mobile/issues/185) and parent [market-first Kasa design epic #164](https://github.com/kemallaydn/fac-pos-mobile/issues/164).

## Implemented behavior

- `src/design-system/components/PosActionButton.tsx` is a palette-token-based, >=56dp touch button for mobile/tablet. Discriminated props require `onPress` only for enabled actions; a `disabled: true` action cannot be given a handler. It exposes accessible button role, meaningful label, disabled state and a readable label in light/dark.
- `src/design-system/components/PosNotice.tsx` offers `neutral`, `caution`, and `hold` presentational variants, with readable text and grouped accessibility announcement. `hold` is assertive, never a success/failed-payment assumption.
- `src/features/cashier/CashierOverview.tsx` uses both components. Exact existing testIDs `cashier-payment-disabled` and `cashier-amount-unavailable` are preserved on native nodes. Visible text remains `Ödenecek tutar: Kullanılamıyor`, and payment stays physically disabled with no `onPress` or money/SDK hook.
- Pure identity-only basket and scoped separation are unchanged, with no new npm library, navigation route, HTTP call, backend contract or device binding.

## Verification plan / evidence levels

| Check | Evidence |
| --- | --- |
| Existing cashier identity-only and disabled checkout | `__tests__/CashierOverview.test.tsx` (Jest, exact-head workflow required) |
| Shared buttons: disabled never invokes, explicit enabled handler, min 56dp | `__tests__/PosDesignPrimitives.test.tsx` |
| Notice: disabled/unknown text, semantic announcements, light/dark | `__tests__/PosDesignPrimitives.test.tsx` |
| TypeScript / lint / Jest / source contract CI | GitHub Actions exact head, record real run IDs in PR |
| Phone/tablet visual screenshot | NOT CAPTURED |
| Android build + TalkBack + 200% font + real device response | NOT RUN, PENDING DEVICE |
| WCAG 2.2 AA contrast audit on a rendered device | NOT RUN, PENDING DESIGN QA |
| PMS/price/tax/stock/payment/provider/fiscal | NOT RUN, NOT ENABLED |

This is the **first Stage 1 Design System component migration**, not completion of Stage 1, the full Kasa epic, a LEG parity item or any production acceptance. Continue with reusable input/scanner/state components, phone/tablet screenshot fixtures and independent physical QA through separate issue-linked PRs.

## Rollback and boundary

Remove these two shared components and restore the previous local CashierOverview styles; the existing session/catalog/recovery/payments remain untouched. An unpriced basket still cannot authorize a sale or payment. Do not present unknown provider outcomes as failed or authorized transactions.
