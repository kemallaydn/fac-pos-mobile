import {useCallback, useEffect, useRef} from 'react';
import type {PosSessionSnapshot} from '../session/posSessionModel';

export type TerminalViewScope = Readonly<{
  session: PosSessionSnapshot | null;
  baseUrl: string;
  merchantId: string | null;
  storeId: string | null;
}>;

// A reused session object can be mutated before React paints. Keep the
// bearer value private to the identity fence; never expose or log it.
type BoundTerminalScope = TerminalViewScope & Readonly<{
  accessTokenAtBind: string | null;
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
  const accessTokenAtBind = session?.accessToken ?? null;
  const currentRef = useRef<BoundTerminalScope>({
    session, baseUrl, merchantId, storeId, accessTokenAtBind,
  });
  if (currentRef.current.session !== session ||
      currentRef.current.baseUrl !== baseUrl ||
      currentRef.current.merchantId !== merchantId ||
      currentRef.current.storeId !== storeId ||
      currentRef.current.accessTokenAtBind !== accessTokenAtBind) {
    currentRef.current = {
      session, baseUrl, merchantId, storeId, accessTokenAtBind,
    };
  }
  const scope = currentRef.current;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {mounted.current = false;};
  }, []);

  // Comparing only the session pointer would revive a delayed identity read
  // after a bearer token is rotated *in place*, even without a rerender.
  // The next render also installs a new scope identity for that new token.
  const isCurrent = useCallback(
    () => mounted.current && currentRef.current === scope &&
      scope.accessTokenAtBind === (scope.session?.accessToken ?? null),
    [scope],
  );
  return {scope, isCurrent};
}
