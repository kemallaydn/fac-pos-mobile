import {NativeModules, Platform} from 'react-native';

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
