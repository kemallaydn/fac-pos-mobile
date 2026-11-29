# POS-MOB | Scanner scope transition input hygiene

Refs: LEG-134 #157, LEG-010 #78, Kasa #164 (remain OPEN for physical acceptance).

Current CatalogPanel revoked server terminal selection and found identity after auth/store/baseURL changes but retained transient barcode string and basket search/filter. This could show data entered in a prior session after relogin. The existing invalidation effect now also clears barcode, basket search and sort, without changing the basket reducer or scanner native focus, Enter, 64-character control, duplicate-submit guards or PMS GET trust.

Jest regression in Leg134ScannerRefocus covers old typed barcode/filter, logout, fresh scope with empty inputs and disabled lookup/focus until valid terminal, light/dark. CI must be run on exact HEAD. Android keyboard wedge, hardware Enter, TalkBack, 200% font, staging and provider integration remain NOT RUN. No money/stock/price/PSP/fiscal/device permission is introduced.
