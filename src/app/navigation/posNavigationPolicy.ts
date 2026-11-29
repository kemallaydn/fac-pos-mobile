import {NAV_ITEMS, type PosRoute} from './posNavigation';
import {
  sessionHasValidScope,
  type PosSessionSnapshot,
  type PosStoreSelection,
} from '../../features/session/posSessionModel';

const ALL_PREVIEW_ROUTES: readonly PosRoute[] = NAV_ITEMS.map(item => item.id);
const NON_OPERATIONAL_ROUTES: readonly PosRoute[] = ['home', 'settings'];

/**
 * LEG-136: UI navigation visibility, not an authorization decision.
 * The backend is still the authority for every operation and permission.
 *
 * Unauthenticated users retain the original non-financial onboarding preview.
 * Once signed in, no Kasa/Fiyat Gör tab appears until a *current* authorized
 * merchant and store are selected. AUDITOR has no cashier route.
 */
export function visiblePosRoutes(
  session: PosSessionSnapshot | null,
  selection: PosStoreSelection | null,
  now: number = Date.now(),
): readonly PosRoute[] {
  if (!session) return ALL_PREVIEW_ROUTES;
  if (!sessionHasValidScope(session, now) || !selection) {
    return NON_OPERATIONAL_ROUTES;
  }

  // Do not trust client-provided names, local store selection or an outdated
  // merchant/store. Only the server-validated session context can grant a
  // *visible tab*, and that never grants server-side financial authority.
  const merchant = session.context.merchants.find(
    item => item.id === selection.merchantId,
  );
  const belongsToMerchant = merchant?.stores.some(
    item => item.id === selection.storeId,
  );
  if (!belongsToMerchant) return NON_OPERATIONAL_ROUTES;

  switch (merchant?.role) {
    case 'OWNER':
    case 'MANAGER':
    case 'CASHIER':
      return ALL_PREVIEW_ROUTES;
    case 'AUDITOR':
    default:
      return NON_OPERATIONAL_ROUTES;
  }
}

/** A now-hidden route must never leave its old component or dock mounted. */
export function resolveVisiblePosRoute(
  requested: PosRoute,
  visibleRoutes: readonly PosRoute[],
): PosRoute {
  return visibleRoutes.includes(requested) ? requested : 'home';
}
