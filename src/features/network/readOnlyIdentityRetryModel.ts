import {PosApiFailure} from '../../infrastructure/http/PosApiClient';
import {
  sessionHasValidScope, type PosSessionSnapshot,
} from '../session/posSessionModel';

/** Network errors on read-only identity GET only, never transaction retry. */
export function shouldOfferIdentityReadRetry(error: unknown): boolean {
  return error instanceof PosApiFailure &&
    (error.kind === 'NETWORK_UNAVAILABLE' || error.kind === 'TIMEOUT');
}

export type IdentityReadRetryScope = Readonly<{
  session: PosSessionSnapshot;
  merchantId: string;
  storeId: string;
  baseUrl: string;
  terminalId: string;
  barcode: string;
}>;

/** Hides retry synchronously on any scope/input change, before React effects. */
export function scopedIdentityRetryVisible({
  retryScope, session, store, baseUrl, terminalId, barcode,
}: Readonly<{
  retryScope: IdentityReadRetryScope | null;
  session: PosSessionSnapshot | null;
  store: Readonly<{merchantId: string; storeId: string}> | null;
  baseUrl: string;
  terminalId: string;
  barcode: string;
}>): boolean {
  return !!retryScope && !!session && !!store &&
    sessionHasValidScope(session) && retryScope.session === session &&
    retryScope.merchantId === store.merchantId &&
    retryScope.storeId === store.storeId && retryScope.baseUrl === baseUrl &&
    retryScope.terminalId === terminalId && retryScope.barcode === barcode;
}
