# POS-MOB-039/044/045 — read-only recovery foreground

- STARTED: integration 069f0d5ba36999e8b5251722591f4259dd893bb4. Existing query preview and restart inspection are read-only; currently unknown lifecycle may admit calls and late results. Require confirmed active lifecycle and retire previous foreground native callbacks after pause/resume. No submission coordinator/bridge, payment, release, mutation, or API changes.
- Test unknown lifecycle without event, late reads, old callbacks after resume and normal explicit reads.

## END
- Focused 13/13, combined 119/119 Jest suites / 2154/2154 tests, 293/293 source contracts, TypeScript/diff-check PASS. Existing normal query fixtures explicitly model active lifecycle. No financial submission, provider, native or staging actions; main untouched.
