# POS-UX-016 | Kasa quantity editor identity hygiene

Refs mobile #201 quantity architecture, #164 market Kasa and #160 accessibility. Partial source-level improvement only.

The transient `QuantityEditor` state contains an editable (not persisted) quantity and per-product warning. Before this change, its reset effect only depended on `quantity`, so an embedding host that **reused the same component instance** with another `barcode` but the **same quantity** could show the previous product's unsaved number/error under the new product description. The existing Kasa list uses keyed rows, but this reusable component must also defend its own identity boundary.

The reset effect now uses `[quantity, barcode]`: new barcode resets draft from the newly confirmed input quantity and clears the warning. Normal edits for the same product do not reset; price/stock/financial behavior is unchanged. The tests simulate reusing the instance at quantity=7, first with a warning, then with unsaved value 45, then verifying the next product starts at 7 without warnings or previous callbacks. Covers light/dark variants. Tests/CI cannot prove physical Android focus, TalkBack or 200% font: those are NOT RUN. No real payment, stock, VAT, terminal SDK or provider E2E.
