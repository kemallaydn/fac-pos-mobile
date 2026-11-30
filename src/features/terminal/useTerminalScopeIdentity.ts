import {useCallback, useEffect, useRef} from 'react';
import type {PosSessionSnapshot} from '../session/posSessionModel';

export type TerminalViewScope = Readonly<{
  session: PosSessionSnapshot | null;
  baseUrl: string;
  merchantId: string | null;
  storeId: string | null;
}>;

/**
 * Shared, render-time scope identity for both read-only terminal screens.
 *
 * A -> B -> A always creates a fresh identity. Comparing only URL strings
 * or a reused session pointer would incorrectly revive old native callbacks
 * and an old cached eligible-terminal list before effect cleanup.
 *
 * This is UI-scope isolation, NOT device pairing or payment authority.
 */
export function useTerminalScopeIdentity({
  session, baseUrl, merchantId, storeId,
}: TerminalViewScope): Readonly<{
  scope: TerminalViewScope;
  isCurrent(): boolean;
}> {
  const currentRef = useRef<TerminalViewScope>({
    session, baseUrl, merchantId, storeId,
  });
  if (currentRef.current.session !== session ||
      currentRef.current.baseUrl !== baseUrl ||
      currentRef.current.merchantId !== merchantId ||
      currentRef.current.storeId !== storeId) {
    currentRef.current = {session, baseUrl, merchantId, storeId};
  }
  const scope = currentRef.current;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {mounted.current = false;};
  }, []);

  const isCurrent = useCallback(
    () => mounted.current && currentRef.current === scope,
    [scope],
  );
  return {scope, isCurrent};
}
