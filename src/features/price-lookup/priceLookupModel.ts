import type {
  CatalogIdentityItem,
  CatalogIdentityResult,
} from '../../infrastructure/http/PosApiClient.ts';

const BARCODE = /^[A-Za-z0-9._-]{1,64}$/;

export type PriceLookupDecision = Readonly<
  | {kind: 'FOUND'; item: CatalogIdentityItem; message: string}
  | {kind: 'NOT_FOUND' | 'UNKNOWN' | 'MISMATCH'; item: null; message: string}
>;

/**
 * Product-identity projection for a standalone Price Lookup screen.
 * A FOUND identity is NOT evidence of price, VAT, inventory or a sale.
 * Only the three approved identity fields leave this boundary.
 */
export function decidePriceLookup(
  response: CatalogIdentityResult,
  requestedBarcode: string,
): PriceLookupDecision {
  if (!BARCODE.test(requestedBarcode)) {
    return {kind: 'UNKNOWN', item: null, message: 'Geçersiz barkod.'};
  }
  if (response.status === 'NOT_FOUND') {
    return {kind: 'NOT_FOUND', item: null, message: 'Barkod için ürün bulunamadı.'};
  }
  if (response.status !== 'FOUND' || !response.item) {
    return {kind: 'UNKNOWN', item: null, message: 'Ürün doğrulaması tamamlanamadı.'};
  }
  const item = response.item;
  if (item.barcode !== requestedBarcode ||
      !BARCODE.test(item.barcode) ||
      typeof item.stockCode !== 'string' || !item.stockCode.trim() ||
      typeof item.description !== 'string' || !item.description.trim()) {
    return {kind: 'MISMATCH', item: null, message: 'PMS farklı veya eksik ürün kimliği döndürdü.'};
  }
  // Whitelist fields explicitly: never forward untrusted provider pricing data.
  return {
    kind: 'FOUND',
    item: Object.freeze({
      barcode: item.barcode,
      stockCode: item.stockCode,
      description: item.description,
    }),
    message: 'Ürün kimliği doğrulandı. Fiyat, KDV ve stok henüz doğrulanmadı.',
  };
}

export function isPriceLookupBarcode(value: string): boolean {
  return BARCODE.test(value);
}


/**
 * LEG-010: local-only explicit recovery of keyboard-wedge barcode input focus.
 * Caller must verify current session, server-owned store/eligible terminal,
 * and idle lookup/terminal refresh before enabling. No scan, price, provider,
 * payment or network action is performed by this helper.
 */
export function focusAuthorizedPriceLookupBarcode(
  allowed: boolean,
  input: Readonly<{focus(): void}> | null | undefined,
): boolean {
  if (!allowed || !input) return false;
  input.focus();
  return true;
}
