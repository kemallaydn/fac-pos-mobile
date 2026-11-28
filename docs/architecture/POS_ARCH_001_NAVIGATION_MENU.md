# POS-ARCH-001 | Extract phone/tablet local navigation menu

Refs [issue #187](https://github.com/kemallaydn/fac-pos-mobile/issues/187) and [modern cashier UX epic #164](https://github.com/kemallaydn/fac-pos-mobile/issues/164). This is a **source-only behavior-preserving architecture slice**, not a functional checkout or new retail UX acceptance.

## Before

`src/app/PosAppShell.tsx` owned the `menu()` function, four route tabs and nav-specific StyleSheet entries alongside session, basket and screen coordination. Phone and tablet called the same local function. A scoped session, authenticated catalog and payment-disabled state remain owned by AppShell.

## After

- New `src/app/navigation/PosNavigationMenu.tsx` renders the **same** `NAV_ITEMS` from `posNavigation.ts` using the same route `PosRoute` union and `nav-*` test IDs.
- `PosAppShell.tsx` passes local state `route`, `setRoute`, `tablet`, and semantic theme palette; it keeps lifecycle, input focus, session/store reset, basket and financial safety behavior.
- In both layouts, tabs retain accessible role, exact title and hints, selected state, minimum 56dp touch target, light/dark colors; tablet displays text hints, phone only accessibility hints.
- No new package, Android code, network request, navigation SDK or real payment/terminal route.

## Source-only verification / acceptance

| Area | Test / proof |
| --- | --- |
| Four routes, selected state, onPress, accessible hints | `__tests__/PosNavigationMenu.test.tsx` (new Jest tests) |
| Existing shell route transitions and visible safe cashier flow | `__tests__/App.test.tsx`, `__tests__/PosBasketUndoShell.test.tsx` unchanged |
| TypeScript, lint, Jest + exact-head CI | Run GitHub Actions; cite run IDs and full head SHA in PR |
| Android handset/tablet screenshots, TalkBack/200% text | **NOT RUN**; required before UX acceptance |
| Terminal hardware, PSP, PMS, price/stock, fiscal API | **NOT RUN**, remains disabled |

This is M1 in the [mobile architecture evolution plan](MOBILE_ARCHITECTURE_EVOLUTION.md), not a completion of M1, #164 or the 145-LEG register. Future PRs should continue splitting AppShell's session and screen composition, preserving route IDs and asynchronous state guards.
