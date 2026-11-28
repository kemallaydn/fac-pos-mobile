import type {CatalogDraftLine} from '../catalog/catalogDraftModel.ts';

/** Read-only presentation data, not an item authorization or a sale. */
export type CashierRecentLine = Readonly<Pick<
  CatalogDraftLine, 'barcode' | 'description' | 'quantity'
>>;

/**
 * Render only the four most recently appended identity-only draft entries.
 * This never changes the basket order, quantities, price, or server state.
 * Without an authenticated store scope, return no product identities.
 */
export function recentCashierLines(
  lines: readonly CatalogDraftLine[],
  scoped: boolean,
): readonly CashierRecentLine[] {
  if (!scoped) return Object.freeze([]);
  const entries = lines.slice(-4).reverse()
    .filter(line => typeof line.barcode === 'string' &&
      /^[A-Za-z0-9._-]{1,64}$/.test(line.barcode) &&
      typeof line.description === 'string' && !!line.description.trim() &&
      Number.isSafeInteger(line.quantity) && line.quantity > 0)
    .map(line => Object.freeze({
      barcode: line.barcode,
      description: line.description,
      quantity: line.quantity,
    }));
  return Object.freeze(entries);
}
