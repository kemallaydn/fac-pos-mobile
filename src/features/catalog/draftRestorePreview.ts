import type {CatalogDraftLine} from './catalogDraftModel.ts';
import type {IdentityDraftLine} from '../../infrastructure/http/PosApiClient.ts';

/**
 * Non-monetary, bounded preview of a server-fetched draft before overwriting
 * the cashier's volatile basket. This function never returns a price, stock
 * reservation, payment authorization, or a modified basket.
 */
export type DraftRestoreChange = Readonly<{
  kind: 'ADDED' | 'REMOVED' | 'QUANTITY_CHANGED' | 'IDENTITY_CHANGED';
  barcode: string;
  description: string;
  oldQuantity: number;
  newQuantity: number;
  oldStockCode: string | null;
  newStockCode: string | null;
}>;

export type DraftRestorePreview = Readonly<{
  currentLineCount: number;
  restoredLineCount: number;
  added: number;
  removed: number;
  quantityChanged: number;
  identityChanged: number;
  unchanged: number;
  changes: readonly DraftRestoreChange[];
}>;

const BARCODE = /^[A-Za-z0-9._-]{1,64}$/;

function indexLines(lines: readonly CatalogDraftLine[] | readonly IdentityDraftLine[]) {
  if (!Array.isArray(lines) || lines.length > 80) throw new Error('INVALID_DRAFT_PREVIEW');
  const seen = new Map<string, CatalogDraftLine>();
  for (const line of lines) {
    if (line == null || typeof line.barcode !== 'string' ||
        !BARCODE.test(line.barcode) || seen.has(line.barcode) ||
        typeof line.stockCode !== 'string' || !line.stockCode.trim() ||
        typeof line.description !== 'string' || !line.description.trim() ||
        !Number.isSafeInteger(line.quantity) || line.quantity < 1 ||
        line.quantity > 999) {
      throw new Error('INVALID_DRAFT_PREVIEW');
    }
    seen.set(line.barcode, line);
  }
  return seen;
}

export function buildUnpricedDraftRestorePreview(
  current: readonly CatalogDraftLine[],
  incoming: readonly IdentityDraftLine[],
): DraftRestorePreview {
  const existing = indexLines(current);
  const restored = indexLines(incoming);
  const changes: DraftRestoreChange[] = [];
  let added = 0, removed = 0, quantityChanged = 0, identityChanged = 0;
  for (const item of incoming) {
    const previous = existing.get(item.barcode);
    if (!previous) {
      added++;
      changes.push({
        kind: 'ADDED', barcode: item.barcode, description: item.description,
        oldQuantity: 0, newQuantity: item.quantity, oldStockCode: null,
        newStockCode: item.stockCode,
      });
    } else if (previous.stockCode !== item.stockCode ||
        previous.description !== item.description) {
      identityChanged++;
      changes.push({
        kind: 'IDENTITY_CHANGED', barcode: item.barcode,
        description: previous.description + ' → ' + item.description,
        oldQuantity: previous.quantity, newQuantity: item.quantity,
        oldStockCode: previous.stockCode, newStockCode: item.stockCode,
      });
    } else if (previous.quantity !== item.quantity) {
      quantityChanged++;
      changes.push({
        kind: 'QUANTITY_CHANGED', barcode: item.barcode,
        description: item.description,
        oldQuantity: previous.quantity, newQuantity: item.quantity,
        oldStockCode: previous.stockCode, newStockCode: item.stockCode,
      });
    }
  }
  for (const item of current) {
    if (!restored.has(item.barcode)) {
      removed++;
      changes.push({
        kind: 'REMOVED', barcode: item.barcode, description: item.description,
        oldQuantity: item.quantity, newQuantity: 0,
        oldStockCode: item.stockCode, newStockCode: null,
      });
    }
  }
  return {
    currentLineCount: current.length,
    restoredLineCount: incoming.length,
    added, removed, quantityChanged, identityChanged,
    unchanged: incoming.length - added - quantityChanged - identityChanged,
    changes,
  };
}
