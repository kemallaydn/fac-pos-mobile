import type {EligiblePosTerminal} from '../../infrastructure/http/PosApiClient.ts';
import {
  selectAuthorizedStore,
  sessionHasValidScope,
  type PosSessionSnapshot,
  type PosStoreSelection,
} from '../session/posSessionModel.ts';

/**
 * Pure, feature-agnostic scope gate shared by cashier and PriceLookup.
 * Local merchant/store *labels* are never authority: resolve trusted labels
 * from the current authenticated server context by exact IDs.
 */
export function resolveVerifiedTerminalStore(
  session: PosSessionSnapshot | null,
  selected: PosStoreSelection | null,
  now: number = Date.now(),
): PosStoreSelection | null {
  if (!session || !selected || !sessionHasValidScope(session, now)) return null;
  return selectAuthorizedStore(
    session.context, selected.merchantId, selected.storeId,
  );
}

/**
 * A terminal choice must match the current server eligible list by exact ID
 * and code. List membership is neither physical device possession nor payment
 * authority. An unverified standalone UUID is never an eligible selection.
 */
export function terminalIsEligible(
  selected: EligiblePosTerminal | null,
  eligible: readonly EligiblePosTerminal[],
): boolean {
  return !!selected && eligible.some(item =>
    item.id === selected.id && item.code === selected.code);
}
