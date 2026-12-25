import type {
  EligiblePosTerminal, EligiblePosTerminalQuery, EligiblePosTerminalsResponse,
} from '../../infrastructure/http/PosApiClient.ts';
import type {PosSessionSnapshot, PosStoreSelection} from
  '../session/posSessionModel.ts';
import {resolveVerifiedTerminalStore} from './terminalScopeModel.ts';

type TerminalReadPort = (query: EligiblePosTerminalQuery) =>
  Promise<EligiblePosTerminalsResponse>;

export type TerminalLoadResult =
  | Readonly<{kind: 'LOADED'; terminals: readonly EligiblePosTerminal[]}>
  | Readonly<{kind: 'DENIED' | 'IGNORED' | 'STALE'; terminals: readonly []}>;

type LoadInput = Readonly<{
  session: PosSessionSnapshot | null;
  selectedStore: PosStoreSelection | null;
  read: TerminalReadPort;
  isCurrent(): boolean;
}>;

/**
 * Shared, injected read-only application boundary for terminal eligibility.
 * A server-listed ID is NOT proof of a physically bound payment terminal.
 *
 * Stateful gate lives per-screen instance; invalidating an older request
 * cannot release or overwrite a newer one. No React, HTTP implementation,
 * persistence, native SDK or financial dependency.
 */
export function createEligibleTerminalLoader() {
  let generation = 0;
  let loading = false;

  return {
    isLoading(): boolean { return loading; },

    invalidate(): void {
      generation++;
      loading = false;
    },

    async load(input: LoadInput): Promise<TerminalLoadResult> {
      if (loading) return {kind: 'IGNORED', terminals: []};
      const store = resolveVerifiedTerminalStore(input.session, input.selectedStore);
      if (!store || !input.session || !input.isCurrent()) {
        return {kind: 'DENIED', terminals: []};
      }

      // Capture the original authority before I/O. A different *authorized*
      // store or rotated token is still a different request scope, even if
      // the caller accidentally mutates a reused JS object in place.
      const merchantId = store.merchantId;
      const storeId = store.storeId;
      const accessToken = input.session.accessToken;
      const actorId = input.session.user.id;
      const expiresAt = input.session.accessTokenExpiresAt;
      const context = input.session.context;
      const role = context.merchants.find(m => m.id === merchantId)?.role;
      const ticket = ++generation;
      loading = true;
      const stillValid = () => {
        if (ticket !== generation || !input.isCurrent() ||
            input.session?.accessToken !== accessToken ||
            input.session.user.id !== actorId || input.session.accessTokenExpiresAt !== expiresAt ||
            input.session.context !== context ||
            context.merchants.find(m => m.id === merchantId)?.role !== role) return false;
        const currentStore = resolveVerifiedTerminalStore(
          input.session, input.selectedStore);
        return currentStore?.merchantId === merchantId &&
          currentStore?.storeId === storeId;
      };

      try {
        const result = await input.read({
          accessToken,
          merchantId,
          storeId,
        });
        if (!stillValid()) return {kind: 'STALE', terminals: []};
        return {kind: 'LOADED', terminals: result.terminals};
      } catch (error) {
        // Do not leak network errors from a request belonging to an old scope.
        if (!stillValid()) return {kind: 'STALE', terminals: []};
        throw error;
      } finally {
        if (generation === ticket) loading = false;
      }
    },
  };
}
