import {useCallback, useRef, useState} from 'react';
import type {EligiblePosTerminal} from '../../infrastructure/http/PosApiClient';
import {terminalIsEligible} from './terminalScopeModel';
import {
  useTerminalScopeIdentity, type TerminalViewScope,
} from './useTerminalScopeIdentity';

const EMPTY_TERMINALS: readonly EligiblePosTerminal[] = Object.freeze([]);

type CandidateSnapshot = Readonly<{
  scope: TerminalViewScope;
  terminals: readonly EligiblePosTerminal[];
}>;

/**
 * Shared React application state for server-listed terminal candidates.
 *
 * Each accepted list has a unique snapshot identity. Old native callbacks
 * cannot select from a prior list after refresh, even when the operator,
 * store, URL and candidate ID are identical. A->B->A has a new scope epoch.
 * This only governs read-only eligibility, never device/payment authority.
 */
export function useEligibleTerminalState(input: TerminalViewScope) {
  const {scope, isCurrent} = useTerminalScopeIdentity(input);
  const [snapshot, setSnapshot] = useState<CandidateSnapshot | null>(null);
  const latest = useRef<CandidateSnapshot | null>(null);

  const isListCurrent = useCallback((): boolean => {
    return isCurrent() && snapshot !== null && latest.current === snapshot &&
      snapshot.scope === scope;
  }, [isCurrent, snapshot, scope]);
  const hasLoaded = isListCurrent();
  const terminals: readonly EligiblePosTerminal[] =
    hasLoaded && snapshot ? snapshot.terminals : EMPTY_TERMINALS;

  const clear = useCallback((): void => {
    if (!isCurrent()) return;
    // Revoke retained onPress handlers synchronously, before React re-renders.
    latest.current = null;
    setSnapshot(null);
  }, [isCurrent]);

  const accept = useCallback((items: readonly EligiblePosTerminal[]): boolean => {
    if (!isCurrent()) return false;
    // Own and freeze the exact server-list identity. TypeScript readonly alone
    // cannot stop a network adapter or consumer from mutating the original
    // array/object after acceptance and silently changing eligibility.
    const terminals: readonly EligiblePosTerminal[] = Object.freeze(
      items.map(({id, code}) => Object.freeze({id, code})),
    );
    const next: CandidateSnapshot = {scope, terminals};
    latest.current = next;
    setSnapshot(next);
    return true;
  }, [isCurrent, scope]);

  const canSelect = useCallback((candidate: EligiblePosTerminal): boolean => {
    return isListCurrent() && snapshot !== null &&
      terminalIsEligible(candidate, snapshot.terminals);
  }, [isListCurrent, snapshot]);

  return {
    scope, isCurrent, isListCurrent, terminals, hasLoaded, clear, accept, canSelect,
  };
}
