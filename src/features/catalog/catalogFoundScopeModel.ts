import type {CatalogIdentityItem} from '../../infrastructure/http/PosApiClient';
import {
  sessionHasValidScope, type PosSessionSnapshot,
} from '../session/posSessionModel';

/** Identity-only verification result; carries the origin of read-only GET. */
export type ScopedCatalogFound = Readonly<{
  item: CatalogIdentityItem;
  session: PosSessionSnapshot;
  merchantId: string;
  storeId: string;
  baseUrl: string;
  terminalId: string;
  barcode: string;
}>;

type Scope = Readonly<{
  found: ScopedCatalogFound | null;
  session: PosSessionSnapshot | null;
  store: Readonly<{merchantId: string; storeId: string}> | null;
  baseUrl: string;
  terminalId: string;
  barcode: string;
}>;

/** Display and add only the identity returned for this exact trusted scope. */
export function currentCatalogFound({
  found, session, store, baseUrl, terminalId, barcode,
}: Scope): CatalogIdentityItem | null {
  if (!found || !session || !store || !sessionHasValidScope(session) ||
      found.session !== session || found.merchantId !== store.merchantId ||
      found.storeId !== store.storeId || found.baseUrl !== baseUrl ||
      found.terminalId !== terminalId || found.barcode !== barcode ||
      found.item.barcode !== barcode) return null;
  return found.item;
}
