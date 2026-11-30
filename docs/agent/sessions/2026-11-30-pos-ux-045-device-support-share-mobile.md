# POS-UX-045 | Explicit safe device support summary

## START (2026-11-30T12:44:47.847Z)
- Agent/tool: GPT-6 via GitHub connector. Repo: `kemallaydn/fac-pos-mobile`.
- Current branch: `feat/pos-ux-045-safe-device-support-share` from verified mobile main `f9d8859bf42952fd471ba2855f6e55e9a6a4b59f`, backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`.
- Mobile/backend open PRs: 0/0 at START. Mobile main JavaScript and contracts runs `46420767132` / `46420767182` both SUCCESS on exact main `f9d8859bf42952fd471ba2855f6e55e9a6a4b59f`. No local checkout access; working tree/uncommitted state NOT CHECKED.
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/289; partial LEG-144 #163; previous work POS-CI-001 #288 merged.
- Legacy source inspected: `kemallaydn/mobile-sales-new@6e58d67e28e2383cfb5152a43b7ae5d874d92718/src/screens/Settings/Tablet/index.js` has password-gated Other Settings and vendor/native PAYCORE/PAX menu, not a safe support export. Never port native menu or privileged authority. Existing modern `DeviceDiagnosticsPanel` already shows sanitized OS/viewport/fontScale and explicit unknown hardware state.
- Objective: opt-in OS Share sheet with sanitized non-sensitive diagnostic summary only; safe current metrics, no silent transmission, no raw errors, double tap/unmount guards. No backend/PSP/payment, provider/device SDK, stock/tax/pricing, new dependency or network action.
- Planned files: `src/features/device/deviceDiagnosticsModel.ts`, `src/features/device/DeviceDiagnosticsPanel.tsx`, their existing Jest tests, `docs/design/LEG_144_READONLY_DEVICE_DIAGNOSTICS.md`, `PROJECT_STATUS.md`, this checkpoint.
- Real Android share-sheet, TalkBack/200%-font, scanner/scale/printer/PSP hardware, staging/provider and financial authorization: NOT RUN. Local TypeScript/Jest/ESLint: NOT RUN at START. Exact-head CI required before merging.

## NEXT
1. Add sanitizer-backed static export and explicit disabled/busy-safe share control.
2. Light/dark/pure confidentiality tests, documentation; open narrow PR.
3. Verify exact-head CI and squash only if both required workflows SUCCESS; keep LEG-144 issue #163 open for real device acceptance.

## CHECKPOINT (2026-11-30T12:46:25.332Z) | IN_PROGRESS

- Sanitized public summary builder: commit `542e8618c90c4affcb10643ca1d16c21862fe989`, `deviceDiagnosticsModel.ts`; ensures no identity/device/payment fields.
- Panel: commit `9d7110ccd0af56802cf2a00179a7273f0c651556`; React Native OS `Share.share` on explicit press, accessible min56dp, single-flight/no-op after unmount, latest metrics, error without raw native exception.
- Jest: `dc1daf7c997211a70ef078ae920074fce85fd80d`, `dff7862337a5e581ff48a41d61d9a53f81bda7b7`; model exact/hostile values plus light/dark user action, cancellation, double press, retained stale onPress and native-error warning. Source spec updated `7c21dabc00b949245ad1abb4aac4dc14e8e6acd4`, status updated `28e230e58a4c672c5855c0a76877753cff3e3c3e`.
- Local TS/ESLint/Jest NOT RUN, exact-head CI pending. Backend, PSP, TMS, money, fiscal, device SDK and legacy privileged menus unchanged. Physical Android share sheet, TalkBack, screenshot, scanner, real provider NOT RUN.
- NEXT: PR with issue #289 + LEG-144 #163 references; exact-head CI, repair any failures, squash merge only with JS and Source Contracts completed SUCCESS, then verify main push checks.
