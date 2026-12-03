import {useCallback, useState} from 'react';
import type {TerminalViewScope} from './useTerminalScopeIdentity';

type ScopedNotice = Readonly<{scope: TerminalViewScope; message: string}>;

/** Notices can only be shown for the exact terminal origin epoch, including A-B-A. */
export function useTerminalScopedNotice(scope: TerminalViewScope, isCurrent: () => boolean) {
  const [tagged, setTagged] = useState<ScopedNotice | null>(null);
  const setNotice = useCallback((message: string): void => {
    if (!isCurrent()) return;
    setTagged(message ? {scope, message} : null);
  }, [scope, isCurrent]);
  return {notice: tagged?.scope === scope ? tagged.message : '', setNotice};
}
