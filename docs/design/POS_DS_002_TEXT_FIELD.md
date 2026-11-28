# POS-DS-002 | Shared accessible text field for safe connectivity

Refs [issue #189](https://github.com/kemallaydn/fac-pos-mobile/issues/189) and [Retail POS Design System Stage 1](RETAIL_POS_DESIGN_SYSTEM_PLAN.md).

## Source behavior (no provider readiness claims)

- `src/design-system/components/PosTextField.tsx` is a controlled, palette-token-based `TextInput` that preserves explicit caller-owned `value`, `onChangeText`, `editable`, keyboard type, URL capitalization/correction behavior, max length, hint, label and placeholder. It never validates HTTPS, grants merchant/store privileges or infers financial readiness.
- `src/features/connectivity/ConnectivityPanel.tsx` now consumes this component for existing `backend-base-url-input`. The displayed user text, placeholder `https://pos.example.com`, keyboardType=`url`, maxLength=250, autoCorrect=false and autoCapitalize=`none` are preserved.
- The panel's existing lock gate stays authoritative in that UI: a live session prevents base URL edits. Ping remains a user-triggered read-only call; ping success is **not** a token, identity, POS terminal or payment confirmation.
- Input height uses the existing `layoutTokens.minTouchTarget` (56dp) rather than a duplicated numeric style. Light/dark color tokens preserved. No new dependency or backend/Android code.

## Verification and remaining gates

| Test / check | Proof |
| --- | --- |
| Theme, controlled input, accessibility, minTouchTarget, URL keyboard/maxLength | `__tests__/PosTextField.test.tsx` |
| Connectivity locked session refuses URL change | `__tests__/PosTextField.test.tsx` |
| Existing full POS shell and URL input compatibility | `__tests__/App.test.tsx`, exact-head CI |
| Source TS/ESLint/Jest/HTTP | Required GitHub Actions on exact PR head |
| Rendered phone/tablet screenshots, TalkBack/200% text, external keyboard | **NOT RUN**; physical/design QA separately |
| Scanner hardware, payment, PMS, stock, fiscal and native device | **NOT RUN**; no activation or certification claim |

This is a small Stage 1 adoption, not full Design System, cashier UX epic or LEG acceptance. Use the same component later with an **application-owned scanner focus/Enter controller** only after separate LEG scanner behavior and physical device tests. It does not implement scanner behavior itself.
