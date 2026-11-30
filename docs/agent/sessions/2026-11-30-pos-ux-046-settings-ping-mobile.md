# POS-UX-046 | Settings ping scope isolation

## START (2026-11-30T12:56:59.898Z)
- Agent: GPT-6 GitHub connector, repo `kemallaydn/fac-pos-mobile`, branch `fix/pos-ux-046-settings-ping-scope-guards` from verified main `45981461b584ced58e490dd0a76fdc22552cb50b`.
- Partner backend main `952ca9c99d7b0dae546d489c5cece2ad83a05ad5`. Open mobile/backend PRs 0/0. Main source and JS runs 46422810115 / 46422810108 completed SUCCESS on exact `45981461b584ced58e490dd0a76fdc22552cb50b`. Local checkout/uncommitted state NOT CHECKED.
- Issue: https://github.com/kemallaydn/fac-pos-mobile/issues/291; refs LEG-139 #161 and settings design #189. Previous POS-UX-045 #290 merged, 501/501 Jest, physical Android/device not run.
- Source observation: Settings `ConnectivityPanel.tsx` only invalidates pending generation on local URL edits and unmount, not external URL/locked prop updates. Old native input/onPress handlers can refer to prior origin or session; repeated ping taps can issue duplicate anonymous GET calls. Kasa banner's separate latest origin ref is not sufficient to guard Settings.
- Objective: unique per-URL/lock render-scope identity + single-flight exact current ping and status; no change to GET endpoint, HTTPS transport, session/payment/price/stock/device capabilities, SDK, staging or release.
- Planned files: `src/features/connectivity/ConnectivityPanel.tsx`, `__tests__/ConnectivityStalePingCallbacks.test.tsx`, `docs/design/POS_UX_046_SETTINGS_PING_SCOPE.md`, `PROJECT_STATUS.md`, this session.
- Local TypeScript/ESLint/Jest, real Android/scanner/TalkBack/200% font/staging/provider NOT RUN at START. Exact-head source JS and Source Contracts CI required before squash merge.
- NEXT: implement fail-closed scope and tests; open PR; inspect head-specific CI, repair failures and merge only with two SUCCESS workflows.
