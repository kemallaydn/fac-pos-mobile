import React, {useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {space, type PosPalette} from '../../design-system/posTheme';
import PosTextField from '../../design-system/components/PosTextField';
import PosNotice, {type PosNoticeTone} from '../../design-system/components/PosNotice';
import {createPosApiClient} from '../../infrastructure/http/PosApiClient';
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

/** No address or token persisted. Read-only ping is initiated only by touch. */
export default function ConnectivityPanel({
  palette, baseUrl, onBaseUrlChange, locked,
}: Props) {
  const [stage, setStage] = useState<ConnectionStage>('idle');
  const generation = useRef(0);
  const s = makeStyles(palette);
  const message = describeConnectionStage(stage);
  const disabled = !baseUrl.trim() || stage === 'checking';

  // A late response must not update the screen after unmount.
  useEffect(() => () => {
    generation.current += 1;
  }, []);

  function changeBaseUrl(value: string) {
    generation.current += 1;
    if (!locked) onBaseUrlChange(value);
    setStage('idle');
  }

  async function check() {
    const current = ++generation.current;
    setStage('checking');
    try {
      const api = createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 6000});
      await api.ping();
      if (current === generation.current) {
        setStage('process-reachable');
      }
    } catch (error: unknown) {
      if (current === generation.current) {
        setStage(classifyPingError(error));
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
        onPress={() => {void check();}}
        style={[s.button, disabled && s.disabled]}>
        <Text style={s.buttonText}>Yalnızca ping kontrolü</Text>
      </Pressable>
      <View style={s.status}>
        <PosNotice
          testID="backend-ping-result"
          palette={palette}
          tone={getPingNoticeTone(stage)}
          title={message.title}
          message={message.detail}
        />
      </View>
    </View>
  );
}
