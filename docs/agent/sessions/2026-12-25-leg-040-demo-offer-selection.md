# LEG-040 #96 / LEG-041 #97 — example campaign review
START exact demo d82dc0e9769f982a354d00b0c9e8487fd8b9dd33. Separate sample basket and payment campaign selection, display sample excluded/expired status and require explicit choice. Recreate chooser on basket/amount/method change; blocked when simulated outcome established. Example cards never reprice quote, never infer real eligibility or provider rules. Actual canonical quote, version, expiry, method rules and certified acceptance remain open.

END: full 126 suites/2190 Jest, 298 Node, 85 Python, TS/diff checked, lint 0 errors/120 inherited warnings. 59 partial, 37 not verified; no quote effect, campaign provider, actual pricing or acceptance closure. No CI/main/deployment.
