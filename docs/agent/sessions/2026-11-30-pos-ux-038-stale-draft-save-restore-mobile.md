# POS-UX-038 | Stale save and restore HTTP guard

Date 2026-11-30T11:27:55.898Z, issue #273, branch fix/pos-ux-038-stale-draft-save-restore, mobile baseline 8207c6cb734ffc3938f2bba4cc6d750d5be6c009. Backend 952ca9c99d7b0dae546d489c5cece2ad83a05ad5 unchanged.

Risk: IdentityDraftPanel.current() only validated closure-captured access token/store; retained native save/restore button may make previous token network call after new auth/origin renders, before effects invalidate callbacks. Source commit 9f22faed06d05f5df8431cafb848f93e58359301 inserts latestScope ref at render time, requires same session, backend origin, store IDs and terminal ID at current() before HTTP, preserving all existing authorization and revision checks. Jest commit b2c2aa4f8a6a221b5f34ea08f65173b43ae5e474 covers old save/save-as/restore no HTTP after session+origin switch, fresh current save sends new JWT, light/dark.

Project status commit 6c95c7a729d3661d86847c75671fa177fbad43bb. Tests not executed locally. Require both source-and-types and contracts SUCCESS on exact latest head + clean GitHub mergeability before squash; verify main CI after. No backend or native SDK writes; physical Android, scanner, TalkBack, 200% font, staging/provider NOT RUN.
