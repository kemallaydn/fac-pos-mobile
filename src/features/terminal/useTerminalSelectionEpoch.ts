import {useRef} from 'react';
import type {TerminalViewScope} from './useTerminalScopeIdentity';

type SelectionEpoch = Readonly<{
  scope: TerminalViewScope;
  terminalId: string;
}>;

/**
 * Shared, read-only native-event intent fence for selected terminals.
 * The eligible list can stay unchanged while an operator selects T1 -> T2 -> T1.
 * A retained handler from the first T1 render must never start a stale GET.
 * Revocation is synchronous, before React commits the next selection.
 * Scope authorization and physical terminal/payment authority are separate.
 */
export function useTerminalSelectionEpoch(
  scope: TerminalViewScope, terminalId: string, isScopeCurrent: () => boolean,
): Readonly<{isCurrent(): boolean; invalidate(): void}> {
  const latest = useRef<SelectionEpoch>({scope, terminalId});
  if (latest.current.scope !== scope || latest.current.terminalId !== terminalId) {
    latest.current = {scope, terminalId};
  }
  const captured = latest.current;
  const isCurrent = (): boolean =>
    isScopeCurrent() && latest.current === captured;

  const invalidate = (): void => {
    if (isCurrent()) {
      latest.current = {scope, terminalId};
    }
  };
  return {isCurrent, invalidate};
}
