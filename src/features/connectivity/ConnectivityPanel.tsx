import React, {useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {space, type PosPalette} from '../../design-system/posTheme';
import PosTextField from '../../design-system/components/PosTextField';
import PosNotice, {type PosNoticeTone} from '../../design-system/components/PosNotice';
import {createPosApiClient, PosApiFailure} from '../../infrastructure/http/PosApiClient';
import {
  classifyPingError,
  describeConnectionStage,
  type ConnectionStage,
} from './connectionStatus';

type Props = Readonly<{
  palette: PosPalette;
  baseUrl: string;
  onBaseUrlChange(value: string): void;
  locked: boolean;
}>;

function makeStyles(p: PosPalette) {
  return StyleSheet.create({
    card: {
      padding: space.lg,
      backgroundColor: p.surface,
      borderWidth: 1,
      borderColor: p.border,
      borderRadius: 16,
      marginBottom: space.md,
    },
    title: {fontSize: 16, fontWeight: '700', color: p.ink},
    description: {fontSize: 14, lineHeight: 22, color: p.muted, marginTop: space.sm},
    fieldLabel: {fontWeight: '700', color: p.ink, marginTop: space.lg, marginBottom: space.sm},
    button: {
      minHeight: 56,
      borderRadius: 10,
      marginTop: space.lg,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: p.accent,
    },
    disabled: {opacity: 0.45},
    buttonText: {color: p.canvas, fontSize: 16, fontWeight: '800'},
    status: {marginTop: space.lg},
  });
}

/**
 * Ping progress/reachability is informational, never proof that payment,
 * authenticated store or physical POS terminal operations are ready.
 */
export function getPingNoticeTone(stage: ConnectionStage): PosNoticeTone {
  return stage === 'invalid-url' || stage === 'timeout' ||
    stage === 'unreachable' || stage === 'unexpected'
    ? 'caution'
    : 'neutral';
}

type PingScope = Readonly<{baseUrl: string; locked: boolean}>;
type PingStatus = Readonly<{
  scope: PingScope;
  stage: ConnectionStage;
  /** Only a validated backend-issued UUIDv4, never a sale or provider reference. */
  diagnosticRequestId?: string;
}>;

/** No address or token persisted. Read-only ping is initiated only by touch. */
export default function ConnectivityPanel({
  palette, baseUrl, onBaseUrlChange, locked,
}: Props) {
  // Same URL after A -> B -> A is still a *different* operator action.
  // Native controls may retain closures across external URL/lock changes.
  const scopeRef = useRef<PingScope>({baseUrl, locked});
  if (scopeRef.current.baseUrl !== baseUrl || scopeRef.current.locked !== locked) {
    scopeRef.current = {baseUrl, locked};
  }
  const scope = scopeRef.current;
  const [status, setStatus] = useState<PingStatus>(() => ({scope, stage: 'idle'}));
  const generation = useRef(0);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  // Never show the old origin's status before the scope-reset effect runs.
  const stage = status.scope === scope ? status.stage : 'idle';
  // Scoped to one manually initiated GET. Old origins/locks and successful
  // checks must never expose an unrelated or stale server diagnostic ID.
  const supportCode = status.scope === scope && stage !== 'idle' &&
    stage !== 'checking' && stage !== 'process-reachable'
      ? status.diagnosticRequestId : undefined;
  const s = makeStyles(palette);
  const message = describeConnectionStage(stage);
  const disabled = !baseUrl.trim() || stage === 'checking';

  useEffect(() => {
    generation.current += 1;
    inFlight.current = false;
    setStatus({scope, stage: 'idle'});
  }, [scope]);

  // A late response or retained native event must not act after unmount.
  useEffect(() => () => {
    mounted.current = false;
    generation.current += 1;
    inFlight.current = false;
  }, []);

  function changeBaseUrl(value: string) {
    if (!mounted.current || scopeRef.current !== scope || scope.locked) return;
    generation.current += 1;
    inFlight.current = false;
    setStatus({scope, stage: 'idle'});
    onBaseUrlChange(value);
  }

  async function check() {
    if (!mounted.current || scopeRef.current !== scope ||
        !baseUrl.trim() || inFlight.current) return;
    const current = ++generation.current;
    inFlight.current = true; // Sync fence for retained double-tap handlers.
    setStatus({scope, stage: 'checking'});
    try {
      const api = createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 6000});
      await api.ping();
      if (mounted.current && scopeRef.current === scope &&
          current === generation.current) {
        setStatus({scope, stage: 'process-reachable'});
      }
    } catch (error: unknown) {
      if (mounted.current && scopeRef.current === scope &&
          current === generation.current) {
        setStatus({
          scope, stage: classifyPingError(error),
          diagnosticRequestId: error instanceof PosApiFailure
            ? error.diagnosticRequestId : undefined,
        });
      }
    } finally {
      // An older result must never release a *new* origin's in-flight fence.
      if (scopeRef.current === scope && current === generation.current) {
        inFlight.current = false;
      }
    }
  }

  return (
    <View style={s.card} testID="connectivity-panel">
      <Text style={s.title}>Backend erişim kontrolü</Text>
      <Text style={s.description}>
        Yalnızca uygulama sürecinin ping yanıtını kontrol eder.
        Oturum, banka veya kasa hazır olduğunu kanıtlamaz.
      </Text>
      <Text style={s.fieldLabel}>Sunucu HTTPS adresi</Text>
      {locked ? (
        <Text style={s.description}>
          Aktif oturum varken sunucu değiştirilemez. Önce çıkış yap.
        </Text>
      ) : null}
      <PosTextField
        palette={palette}
        testID="backend-base-url-input"
        accessibilityLabel="Sunucu HTTPS adresi"
        accessibilityHint="Örnek: https://pos.example.com"
        value={baseUrl}
        onChangeText={changeBaseUrl}
        editable={!locked}
        placeholder="https://pos.example.com"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        maxLength={250}
      />
      <Pressable
        testID="backend-ping-button"
        accessibilityRole="button"
        accessibilityLabel="Servis ping kontrolü yap"
        accessibilityState={{disabled}}
        disabled={disabled}
        onPress={() => {
          // Native may retain a handler captured while this button was
          // disabled; it must not trigger a surprise ping after completion.
          if (!disabled) void check();
        }}
        style={[s.button, disabled && s.disabled]}>
        <Text style={s.buttonText}>Yalnızca ping kontrolü</Text>
      </Pressable>
      <View style={s.status}>
        <PosNotice
          testID="backend-ping-result"
          palette={palette}
          tone={getPingNoticeTone(stage)}
          title={message.title}
          message={message.detail +
            (supportCode ? ' Destek istek kodu: ' + supportCode : '')}
        />
      </View>
    </View>
  );
}
