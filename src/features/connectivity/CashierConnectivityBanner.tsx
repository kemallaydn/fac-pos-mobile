import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import PosNotice from '../../design-system/components/PosNotice';
import {createPosApiClient, PosApiFailure} from '../../infrastructure/http/PosApiClient';
import {classifyPingError} from './connectionStatus';
import {
  CASHIER_READONLY_PING_INTERVAL_MS,
  describeCashierReachability,
  displayedCashierReachabilityStage,
  type CashierReachabilityObservation,
} from './cashierReachabilityModel';

type Props = Readonly<{
  palette: PosPalette;
  baseUrl: string;
}>;

/**
 * Only while Kasa is mounted and foregrounded, check the anonymous
 * GET /api/v1/system/ping. It never retries a sale, payment or refund.
 * A ping UP is NOT a terminal, login, price or transaction status.
 */
export default function CashierConnectivityBanner({palette, baseUrl}: Props) {
  const generation = useRef(0);
  // Every admitted probe (manual or scheduled) retires the preceding render's
  // retry action immediately, including when its promise settles in one tick.
  const renderedProbeGeneration = generation.current;
  // Captured native onPress handlers must expire across app background/resume,
  // even when the configured HTTPS origin stays the same.
  const manualRetryEpoch = useRef(0);
  const renderedRetryEpoch = manualRetryEpoch.current;
  const inFlight = useRef(false);
  const active = useRef(true);
  // A->B->A must create a fresh origin identity even if its URL text
  // matches an older native retry callback. No credentials are captured.
  const originRef = useRef({baseUrl});
  if (originRef.current.baseUrl !== baseUrl) originRef.current = {baseUrl};
  const origin = originRef.current;
  // Bind each visible observation to the object identity of its request
  // origin. A status from A cannot render as verified for B or for a new A.
  const [observation, setObservation] = useState<CashierReachabilityObservation>(
    () => ({origin, stage: 'unconfigured'}),
  );
  const stage = displayedCashierReachabilityStage(
    observation, origin, baseUrl, active.current,
  );
  const notice = describeCashierReachability(stage);
  // Never show the previous origin's support ID after A -> B -> A, retry,
  // success, background or an in-flight state; it is not a payment reference.
  const supportCode = observation.origin === origin &&
    observation.stage === stage && stage !== 'process-reachable' &&
    stage !== 'checking' ? observation.diagnosticRequestId : undefined;

  const check = useCallback(async () => {
    if (!baseUrl.trim() || originRef.current !== origin ||
        !active.current || inFlight.current) return;
    const current = ++generation.current;
    inFlight.current = true;
    setObservation({origin, stage: 'checking'});
    try {
      const client = createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 6000});
      await client.ping();
      if (current === generation.current && active.current &&
          originRef.current === origin) {
        setObservation({origin, stage: 'process-reachable'});
      }
    } catch (error: unknown) {
      if (current === generation.current && active.current &&
          originRef.current === origin) {
        setObservation({
          origin, stage: classifyPingError(error),
          diagnosticRequestId: error instanceof PosApiFailure
            ? error.diagnosticRequestId : undefined,
        });
      }
    } finally {
      if (current === generation.current) {
        inFlight.current = false;
      }
    }
  }, [baseUrl, origin]);

  useEffect(() => {
    active.current = AppState.currentState !== 'background' &&
      AppState.currentState !== 'inactive';
    if (!baseUrl.trim()) {
      setObservation({origin, stage: 'unconfigured'});
      return;
    }
    if (active.current) {
      void check();
    } else {
      setObservation({origin, stage: 'paused'});
    }

    const poll = setInterval(() => {
      if (active.current) void check();
    }, CASHIER_READONLY_PING_INTERVAL_MS);
    const subscription = AppState.addEventListener('change', next => {
      if (next === 'background' || next === 'inactive') {
        manualRetryEpoch.current += 1;
        active.current = false;
        generation.current += 1; // Do not publish stale responses.
        inFlight.current = false;
        setObservation({origin, stage: 'paused'});
      } else if (next === 'active' && !active.current) {
        manualRetryEpoch.current += 1;
        active.current = true;
        void check();
      }
    });

    return () => {
      clearInterval(poll);
      subscription.remove();
      generation.current += 1;
      inFlight.current = false;
      active.current = false;
    };
  }, [baseUrl, check, origin]);

  const disabled = stage === 'unconfigured' ||
    stage === 'paused' || stage === 'checking';
  const styles = StyleSheet.create({
    wrapper: {marginTop: space.lg, marginBottom: space.lg},
    button: {
      minHeight: layoutTokens.minTouchTarget,
      paddingHorizontal: space.lg,
      marginTop: space.sm,
      borderRadius: 10,
      backgroundColor: palette.surface,
      borderColor: palette.border,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonText: {fontSize: 15, fontWeight: '700', color: palette.ink},
  });

  return (
    <View testID="cashier-reachability-banner" style={styles.wrapper}>
      <PosNotice
        testID="cashier-reachability-status"
        palette={palette}
        tone={notice.tone}
        title={notice.title}
        message={notice.detail +
          (supportCode ? ' Destek istek kodu: ' + supportCode : '')}
      />
      <Pressable
        testID="cashier-reachability-retry"
        accessibilityRole="button"
        accessibilityLabel="Yalnızca sunucu erişimini yeniden kontrol et"
        accessibilityHint="Anonim GET ping yapar. Ödeme, iade veya satış tekrarlamaz."
        accessibilityState={{disabled}}
        disabled={disabled}
        style={[styles.button, disabled && {opacity: 0.45}]}
        onPress={() => {
          if (!disabled && manualRetryEpoch.current === renderedRetryEpoch &&
              generation.current === renderedProbeGeneration &&
              originRef.current === origin && active.current) {
            void check();
          }
        }}>
        <Text style={styles.buttonText}>Bağlantıyı yeniden kontrol et</Text>
      </Pressable>
    </View>
  );
}
