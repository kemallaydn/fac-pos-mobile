# POS-UX-014 | Quantity validation accessible item context

Refs mobile #160 (accessibility), #201 (quantity architecture), #164 (Kasa). Partial source UX only; leave issues open.

A Kasa basket can contain multiple different item rows. QuantityEditor already enforces 1..999 and emits a visible `Adet 1 ile 999 arasında olmalı.` warning on invalid entry, but the previous native Text announcement had no product identity. The native warning now retains exactly the same visible text and stable testID, exposes `accessibilityLabel={description + ': ' + warning}` and uses live-region polite for TalkBack context. The input and apply callbacks, number pad, 56dp minimum, maxLength and quantity business rules are untouched.

Jest source regression tests in QuantityEditor.test.tsx check light/dark invalid zero, product-specific spoken warning, no mutation on invalid entry, clearing warning after valid text and applying valid quantity. Both exact-head CI workflows must succeed. Physical Android TalkBack, font scaling, screen reader order, real scanner and staging/provider acceptance NOT RUN. No money, tax, payment, backend or fiscal authorization change.
