import type {CatalogIdentityItem} from '../../infrastructure/http/PosApiClient.ts';

/**
 * Volatile, non-monetary lookup draft. NOT a sale or payment journal.
 * A trusted server price/stock quote is required before any checkout.
 */
export type CatalogDraftLine = CatalogIdentityItem & Readonly<{quantity: number}>;

const MAX_UNIQUE = 80;
const MAX_QUANTITY = 999;
const BARCODE = /^[A-Za-z0-9._-]{1,64}$/;

function validItem(item: CatalogIdentityItem): boolean {
  return item != null && typeof item.barcode === 'string' &&
    BARCODE.test(item.barcode) && typeof item.stockCode === 'string' &&
    !!item.stockCode.trim() && typeof item.description === 'string' &&
    !!item.description.trim();
}

/** Matches the same limits as addCatalogItem, for honest UI preflight. */
export function canAddCatalogItem(
  lines: readonly CatalogDraftLine[],
  item: CatalogIdentityItem,
): boolean {
  if (!validItem(item)) return false;
  const existing = lines.find(line => line.barcode === item.barcode);
  return existing
    ? existing.stockCode === item.stockCode &&
      existing.description === item.description &&
      existing.quantity < MAX_QUANTITY
    : lines.length < MAX_UNIQUE;
}

export function addCatalogItem(
  lines: readonly CatalogDraftLine[],
  item: CatalogIdentityItem,
): CatalogDraftLine[] {
  if (!validItem(item)) throw new Error('INVALID_CATALOG_ITEM');
  const index = lines.findIndex(line => line.barcode === item.barcode);
  if (index < 0) {
    if (lines.length >= MAX_UNIQUE) throw new Error('CATALOG_DRAFT_FULL');
    // Copy only confirmed identity fields: never accept client-supplied prices.
    return [...lines, {
      barcode: item.barcode, stockCode: item.stockCode,
      description: item.description, quantity: 1,
    }];
  }
  const existing = lines[index];
  if (existing.stockCode !== item.stockCode ||
      existing.description !== item.description) {
    throw new Error('PRODUCT_IDENTITY_CHANGED');
  }
  if (existing.quantity >= MAX_QUANTITY) throw new Error('MAX_QUANTITY');
  return lines.map((line, i) =>
    i === index ? {...line, quantity: line.quantity + 1} : line);
}

export function changeCatalogQuantity(
  lines: readonly CatalogDraftLine[],
  barcode: string,
  quantity: number,
): CatalogDraftLine[] {
  if (!Number.isSafeInteger(quantity) || quantity < 0 || quantity > MAX_QUANTITY) {
    throw new Error('INVALID_QUANTITY');
  }
  if (!lines.some(line => line.barcode === barcode)) {
    throw new Error('ITEM_NOT_IN_DRAFT');
  }
  return quantity === 0
    ? lines.filter(line => line.barcode !== barcode)
    : lines.map(line => line.barcode === barcode ? {...line, quantity} : line);
}

/** View-only, Turkish-aware basket lookup. Never mutates or discards lines. */
export function searchCatalogDraft(
  lines: readonly CatalogDraftLine[], query: string,
): readonly CatalogDraftLine[] {
  const needle = query.trim().toLocaleLowerCase('tr-TR');
  if (!needle) return lines;
  return lines.filter(line => [line.barcode, line.stockCode, line.description]
    .some(value => value.toLocaleLowerCase('tr-TR').includes(needle)));
}

export function catalogDraftItemCount(lines: readonly CatalogDraftLine[]): number {
  return lines.reduce((total, line) => total + line.quantity, 0);
}
