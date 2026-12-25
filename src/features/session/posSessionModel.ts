import {validIsoDate} from '../../infrastructure/http/PosApiClient.ts';
import type {
  AuthorizedPosMerchant,
  AuthorizedPosStore,
  CurrentPosContext,
  CurrentPosUser,
} from '../../infrastructure/http/PosApiClient.ts';

/** A volatile, on-screen-only authentication snapshot. Never persist or log. */
export type PosSessionSnapshot = Readonly<{
  accessToken: string;
  accessTokenExpiresAt: string;
  user: CurrentPosUser;
  context: CurrentPosContext;
}>;

/** A read-only local selection. Never a terminal or sale authorization. */
export type PosStoreSelection = Readonly<{
  merchantId: string;
  storeId: string;
  merchantName: string;
  storeName: string;
}>;

export function sessionHasValidScope(
  session: PosSessionSnapshot | null,
  now: number = Date.now(),
): boolean {
  return !!session &&
    // Same bearer syntax as the HTTP admission boundary. UI validity is
    // never proof of a server-verified JWT, but impossible credentials
    // must not leave a cashier workspace or scoped actions visible.
    typeof session.accessToken === 'string' && !!session.accessToken.trim() &&
    !/[\r\n]/.test(session.accessToken) &&
    typeof session.user?.id === 'string' && !!session.user.id.trim() &&
    typeof session.context?.userId === 'string' &&
    Array.isArray(session.context.merchants) &&
    session.user.id.toLowerCase() === session.context.userId.toLowerCase() &&
    validIsoDate(session.accessTokenExpiresAt) &&
    Date.parse(session.accessTokenExpiresAt) > now;
}

export function selectAuthorizedStore(
  context: CurrentPosContext,
  merchantId: string,
  storeId: string,
): PosStoreSelection | null {
  const merchant: AuthorizedPosMerchant | undefined = context.merchants.find(
    m => m.id === merchantId,
  );
  const store: AuthorizedPosStore | undefined = merchant?.stores.find(
    item => item.id === storeId,
  );
  if (!merchant || !store) return null;
  return {
    merchantId: merchant.id,
    storeId: store.id,
    merchantName: merchant.name,
    storeName: store.name,
  };
}

/**
 * A JS timer can overflow at >2^31-1 ms. Long-lived values are re-checked
 * when the timer wakes or the app resumes; no clock-only check grants access.
 */
export function sessionExpiryTimerDelayMs(
  session: PosSessionSnapshot,
  now: number = Date.now(),
): number {
  if (!validIsoDate(session.accessTokenExpiresAt) || !Number.isFinite(now)) return 0;
  const expiresAt = Date.parse(session.accessTokenExpiresAt);
  return Math.max(0, Math.min(expiresAt - now, 2_147_483_647));
}
