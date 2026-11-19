import {useEffect, useRef} from 'react';
import {AppState} from 'react-native';
import {sessionExpiryTimerDelayMs, sessionHasValidScope} from './posSessionModel';
import type {PosSessionSnapshot} from './posSessionModel';

/**
 * Revoke the in-memory session at the JWT expiry boundary, even when the
 * session UI is not mounted (e.g. the Settings tab is active). Android may
 * suspend JS timers in background; returning foreground re-checks the clock.
 * Does not try an expired bearer against the server or refresh a token.
 */
export function usePosSessionExpiry(
  session: PosSessionSnapshot | null,
  onExpired: (session: PosSessionSnapshot) => void,
): void {
  const callback = useRef(onExpired);
  useEffect(() => {
    callback.current = onExpired;
  }, [onExpired]);

  useEffect(() => {
    if (session === null) return;
    let mounted = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function recheck() {
      if (!mounted || session === null) return;
      if (timer !== undefined) clearTimeout(timer);
      if (!sessionHasValidScope(session)) {
        timer = undefined;
        callback.current(session);
        return;
      }
      timer = setTimeout(recheck, sessionExpiryTimerDelayMs(session));
    }

    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') recheck();
    });
    recheck();
    return () => {
      mounted = false;
      if (timer !== undefined) clearTimeout(timer);
      subscription.remove();
    };
  }, [session]);
}
