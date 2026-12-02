# POS-UX-061 | Radio checked state accessibility in Kasa/Fiyat Gör

State: STARTED | 2026-12-03 Europe/Istanbul
Repo: kemallaydn/fac-pos-mobile
Branch: fix/pos-ux-061-radio-checked-accessibility
Base main: cb4483e5e1b7451b3877464c6c1e52466cf76b53 (PR #338 merged)
Prior exact-head PR #338 JS CI #46977142898 SUCCESS (839 Jest), contracts #46977142698 SUCCESS. Merge-main JS #46977471521 SUCCESS, contracts #46977471622 IN_PROGRESS at start.
Open mobile PRs 0; backend main b177407a34a96a1dee88294677714865698de57e CI SUCCESS.
Issues: mobile #160 LEG-137 accessibility PARTIAL; #177 shared terminal list PARTIAL. Neither should close from source-only changes.

Observed source: shared EligibleTerminalChoices and Catalog basket sort use accessibilityRole='radio' but report accessibilityState.selected instead of checked; PosSessionPanel's radio store selector already uses checked. This can yield inconsistent screen-reader checked announcement. Only two radio groups require the correction; navigation tabs/selected non-radio roles should remain unchanged.

Goal: radio controls announce checked true/false on light/dark phone/tablet without changing testIDs, semantics of authorized terminal list, basket sorting, prices/stock/checkout or API calls. Tests for both terminal variants and Kasa sort controls. No physical TalkBack/VoiceOver/200%/device tests yet. This does not verify physical terminal association or money authorization.

Local Node, RN, device: NOT RUN at start. Merge only exact PR-head both JS TypeScript/ESLint/Jest and source contracts SUCCESS, clean base and SHA-locked squash.

## IN_PROGRESS source checkpoint
Updated `EligibleTerminalChoices.tsx` and `CatalogPanel.tsx` to report radio `checked` true/false. Added test coverage in `EligibleTerminalChoices.test.tsx` four theme/variant cases and `CatalogBasketSort.test.tsx` light/dark sort transitions with no basket mutation. Updated architecture/status/plan. Local tests NOT RUN; exact-head CI mandatory. No financial gate changed.
