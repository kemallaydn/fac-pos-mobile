import type {CatalogIdentityItem} from '../../infrastructure/http/PosApiClient.ts';
import {addCatalogItem, type CatalogDraftLine} from './catalogDraftModel.ts';

export const MAX_BARCODE_BATCH_SCANS = 12;
const BARCODE = /^[A-Za-z0-9._-]{1,64}$/;

/** One barcode per line. Repeated scans intentionally increase quantity. */
export function parseBarcodeBatch(input: string): string[] {
  if (typeof input !== 'string' || input.length > 820) {
    throw new Error('INVALID_BARCODE_BATCH');
  }
  const scans = input.trim().split(/\r?\n/).map(code => code.trim());
  if (scans.length < 1 || scans.length > MAX_BARCODE_BATCH_SCANS ||
      scans.some(code => !BARCODE.test(code))) {
    throw new Error('INVALID_BARCODE_BATCH');
  }
  return scans;
}

export type VerifiedBarcodeBatchPlan = Readonly<{
  lines: readonly CatalogDraftLine[];
  changes: readonly Readonly<CatalogDraftLine & {
    before: number;
    added: number;
  }>[];
  scans: number;
  addedProducts: number;
  changedProducts: number;
}>;

/**
 * Pure atomic preflight for verified identity results. The caller must fetch
 * each barcode with the selected JWT/merchant/store/trusted terminal; no
 * price, stock, payment or side-effectful provider endpoint is used.
 */
export function planVerifiedBarcodeBatch(
  original: readonly CatalogDraftLine[],
  scanned: readonly string[],
  verified: readonly CatalogIdentityItem[],
): VerifiedBarcodeBatchPlan {
  if (!Array.isArray(scanned) || !Array.isArray(verified) ||
      scanned.length === 0 || scanned.length > MAX_BARCODE_BATCH_SCANS ||
      verified.length !== scanned.length) {
    throw new Error('INVALID_BARCODE_BATCH');
  }
  // Drop any accidental unexpected fields from previous local state too.
  let next: CatalogDraftLine[] = original.map(
    ({barcode, stockCode, description, quantity}) =>
      ({barcode, stockCode, description, quantity}),
  );
  for (let i = 0; i < scanned.length; i++) {
    const barcode = scanned[i];
    const item = verified[i];
    if (typeof barcode !== 'string' || !BARCODE.test(barcode) ||
        !item || item.barcode !== barcode) {
      throw new Error('UNVERIFIED_BARCODE_BATCH');
    }
    next = addCatalogItem(next, item);
  }
  const before = new Map(original.map(line => [line.barcode, line.quantity]));
  // Keep the order of first scan even when the basket is sorted differently.
  // Derive all visible quantities from the same validated atomic plan.
  const byCode = new Map(next.map(line => [line.barcode, line]));
  const changes = [...new Set(scanned)].map(barcode => {
    const line = byCode.get(barcode);
    if (!line) throw new Error('UNVERIFIED_BARCODE_BATCH');
    const previous = before.get(barcode) ?? 0;
    return {...line, before: previous, added: line.quantity - previous};
  });
  return {
    lines: next, changes, scans: scanned.length,
    addedProducts: changes.filter(line => !before.has(line.barcode)).length,
    changedProducts: changes.filter(line => before.has(line.barcode)).length,
  };
}
