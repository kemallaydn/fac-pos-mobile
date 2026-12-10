import {NativeModules, Platform} from 'react-native';
import {canonicalPosApiOrigin} from '../http/PosApiClient';

export type SaleRecoveryState = 'EMPTY' | 'BLOCKED' | 'UNAVAILABLE';
type NativeRead = {read(): Promise<unknown>};

export function createSaleRecoveryRead(getNative: () => NativeRead | undefined) {
  return async (): Promise<SaleRecoveryState> => {
    try {
      const native = getNative();
      if (!native || typeof native.read !== 'function') return 'UNAVAILABLE';
      const result = await native.read();
      return result === 'EMPTY' || result === 'BLOCKED' ? result : 'UNAVAILABLE';
    } catch {
      return 'UNAVAILABLE';
    }
  };
}

export const readSaleRecovery = createSaleRecoveryRead(() =>
  Platform.OS === 'android' ? NativeModules.FacSaleRecoveryRead as NativeRead | undefined : undefined);

export type ScopedSaleRecoveryRead = Readonly<{
  origin: string; actorId: string; merchantId: string; storeId: string; terminalId: string;
}>;
type NativeScopedRead = {
  pendingFor(origin: string, actor: string, merchant: string, store: string, terminal: string): Promise<unknown>;
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createScopedSaleRecoveryRead(getNative: () => NativeScopedRead | undefined) {
  return async (scope: ScopedSaleRecoveryRead): Promise<string | null> => {
    const native = getNative();
    if (!native || typeof native.pendingFor !== 'function')
      throw new Error('Local recovery unavailable');
    const origin = canonicalPosApiOrigin(scope.origin);
    const ids = [scope.actorId, scope.merchantId, scope.storeId, scope.terminalId];
    if (origin !== scope.origin || ids.some(id => typeof id !== 'string' || !UUID.test(id)))
      throw new Error('Invalid recovery scope');
    const [actor, merchant, store, terminal] = ids.map(id => id.toLowerCase());
    // A silent Android bridge is unavailable, never an empty journal.
    // Bound the read without retrying or mutating native state. A late
    // transaction UUID cannot escape this already-settled Promise.race.
    let timer: ReturnType<typeof setTimeout> | undefined;
    let result: unknown;
    try {
      const deadline = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Local recovery unavailable')), 5000);
      });
      result = await Promise.race([
        deadline,
        Promise.resolve().then(() => native.pendingFor(origin, actor, merchant, store, terminal)),
      ]);
    } catch {
      throw new Error('Local recovery unavailable');
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
    if (result === null) return null;
    if (typeof result !== 'string' || !UUID.test(result) || result !== result.toLowerCase())
      throw new Error('Invalid recovery response');
    return result;
  };
}

export const readScopedSaleRecovery = createScopedSaleRecoveryRead(() =>
  Platform.OS === 'android' ? NativeModules.FacSaleRecoveryRead as NativeScopedRead | undefined : undefined);
