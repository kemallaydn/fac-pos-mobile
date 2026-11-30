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
): Readonly<{
  isCurrent(): boolean;
  isInputCurrent(): boolean;
  invalidate(allowInitialInput?: boolean): void;
}> {
  const latest = useRef<SelectionEpoch>({scope, terminalId});
  const initialInputBridge = useRef<SelectionEpoch | null>(null);
  if (latest.current.scope !== scope || latest.current.terminalId !== terminalId) {
    latest.current = {scope, terminalId};
    initialInputBridge.current = null;
  }
  const captured = latest.current;
  const isCurrent = (): boolean =>
    isScopeCurrent() && latest.current === captured;

  // React Native can dispatch the initial terminal choice and barcode text
  // in one batch. Only that text input is bridged; never Enter/search/radio.
  // The next render retires the bridge, so retained handlers stay revoked.
  const isInputCurrent = (): boolean => isCurrent() || (
    terminalId === '' && isScopeCurrent() &&
    initialInputBridge.current === captured);
  const invalidate = (allowInitialInput = false): void => {
    if (isCurrent()) {
      initialInputBridge.current =
        allowInitialInput && terminalId === '' ? captured : null;
      latest.current = {scope, terminalId};
    }
  };
  return {isCurrent, isInputCurrent, invalidate};
}
