# POS-UX-010 | Keyboard-aware Kasa phone dock | AGENT START

| Field | Verified baseline |
| --- | --- |
| Session | 2026-11-29-pos-ux-010-keyboard-aware-dock-mobile |
| State | STARTED |
| Started UTC | 2026-11-29T11:56:49.002Z |
| Repo / branch | kemallaydn/fac-pos-mobile / feat/pos-ux-010-keyboard-aware-kasa-dock |
| Mobile main | 9332ef55abde0c44008c5a38aa53b76bb4ceef72 (#207 source merge, exact-head JS and contracts SUCCESS) |
| Backend main | 12497075e0dc86341c944021bdd1f64444a725fb at prior live check, unchanged by mobile work |
| Issue | https://github.com/kemallaydn/fac-pos-mobile/issues/209 (POS-UX-010), parent market #164, LEG-131 #154, LEG-134 #157 |
| Parallel source PR | #208 POS-DS-006 contrast test, reconciled head 603856c3d71381f62abcbc2d23c0e1579c3f55fe, CI contracts SUCCESS, JS QUEUED at start. No concurrent app/keyboard source overlaps. |
| Read | AGENTS.md, AI_HANDOFF.md, SESSION_STATE.md, agent protocol, current AppShell/phone dock and frozen Home/Small legacy source |

## Objective / boundaries

At AppShell phone Kasa only, install React Native native Keyboard show/hide listeners to temporarily remove the **unpriced, disabled-only** pinned dock while a software keyboard is shown, restoring it when the keyboard hides. Preserve CatalogPanel scanner input and CashierOverview recent-only product list in scroll and exact one basket reducer; do not change tablet. Typed props, event cleanup and dedicated Jest event-simulation tests. Do not claim this handles all device/IME combinations; Android native scanner wedge, Android IME, 360/480dp, TalkBack/200% scaling **NOT RUN**.

No role, auth/store, backend, PMS pricing/stock/VAT, TMS/PSP/fiscal, payment, receipt or terminal changes. User-visible money stays unavailable and checkout disabled.

## NEXT

1. Implement narrow presentational Keyboard-aware dock wrapper and wire only AppShell phone operations route; inspect exact source to preserve old state.
2. Test native show/hide subscriptions and route unmount/no ghost events, scope masking, old Jest, and documentation; checkpoint.
3. Open issue-linked PR, run exact-head JS/TS/Jest and source contracts. Resolve failures, reconcile shared status/plan docs after #208 if it merges, and squash only both SUCCESS. Post final SHA or PAUSED_CI.
