import React, {useEffect, useRef, useState} from 'react';
import {AppState, Platform, Pressable, Share, StyleSheet, Text, useWindowDimensions, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import PosNotice from '../../design-system/components/PosNotice';
import {buildPublicDeviceSupportSummary, describePublicDeviceMetrics} from './deviceDiagnosticsModel';

type Props = Readonly<{palette: PosPalette}>;

/**
 * Read-only public device support information.
 * An OS/browser viewport is NOT proof of any attached scanner, payment
 * terminal or printer; never call native vendor menus from this screen.
 */
export default function DeviceDiagnosticsPanel({palette}: Props) {
  const {width, height, fontScale} = useWindowDimensions();
  const runtimeMetrics = {
    os: Platform.OS,
    osVersion: Platform.Version,
    width,
    height,
    fontScale,
  };
  const details = describePublicDeviceMetrics(runtimeMetrics);
  const latestSummary = useRef('');
  latestSummary.current = buildPublicDeviceSupportSummary(runtimeMetrics);
  const sharing = useRef(false);
  const actionGeneration = useRef(0);
  const [renderedActionGeneration, setRenderedActionGeneration] = useState(0);
  const mounted = useRef(true);
  const [busy, setBusy] = useState(false);
  const [shareFailed, setShareFailed] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const foregroundRef = useRef(foreground);
  const shareDisabled = busy || !foreground || AppState.currentState !== 'active';
  // In React StrictMode, mount effects can be set up, cleaned up and set up
  // again while the same screen is still live. Do not permanently revoke it.
  useEffect(() => {
    mounted.current = true;
    return () => {mounted.current = false;};
  }, []);

  useEffect(() => {
    const updateForeground = (active: boolean) => {
      if (!mounted.current || foregroundRef.current === active) return;
      foregroundRef.current = active;
      setForeground(active);
      // Both edges revoke retained gestures. An outstanding native share
      // remains single-flight until it actually settles, even on resume.
      setRenderedActionGeneration(++actionGeneration.current);
    };
    const subscription = AppState.addEventListener('change', state => {
      updateForeground(state === 'active');
    });
    updateForeground(AppState.currentState === 'active');
    return () => subscription.remove();
  }, []);

  async function shareSummary() {
    // Native share-sheet callbacks may be retained after unmount or re-render.
    if (!mounted.current || sharing.current || shareDisabled ||
        !foregroundRef.current || AppState.currentState !== 'active' ||
        renderedActionGeneration !== actionGeneration.current) return;
    // Consume this enabled action before invoking the native sheet. A fresh
    // generation renders even when a resolved promise batches busy true/false.
    const nextGeneration = ++actionGeneration.current;
    sharing.current = true;
    setRenderedActionGeneration(nextGeneration);
    setBusy(true);
    setShareFailed(false);
    try {
      // No network/clipboard or automatic collection. OS share sheet opens
      // only after explicit user action; payload has no token/merchant/device ID.
      await Share.share({message: latestSummary.current});
      // A dismissed share sheet is NOT reported as a successful delivery.
    } catch {
      // Native errors are not printed: paths/identifiers may be embedded.
      if (mounted.current) setShareFailed(true);
    } finally {
      sharing.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  const styles = StyleSheet.create({
    root: {
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surface,
      borderRadius: 16,
      padding: space.lg,
      gap: space.md,
      marginBottom: space.lg,
    },
    heading: {color: palette.ink, fontWeight: '800', fontSize: 17},
    item: {color: palette.ink, fontSize: 14, lineHeight: 22},
    muted: {color: palette.muted, fontSize: 13, lineHeight: 20},
    shareButton: {
      minHeight: layoutTokens.minTouchTarget,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surfaceAlt,
      paddingHorizontal: space.md,
      justifyContent: 'center',
      alignItems: 'center',
    },
    shareButtonText: {color: palette.ink, fontSize: 15, fontWeight: '700'},
    disabled: {opacity: 0.45},
  });
  return (
    <View testID="device-diagnostics-panel" style={styles.root}>
      <Text testID="device-diagnostics-heading" style={styles.heading}
        accessibilityRole="header">
        Cihaz tanılama · salt okunur
      </Text>
      <Text testID="device-diagnostics-os" style={styles.item}>
        İşletim sistemi: {details.platform}
      </Text>
      <Text testID="device-diagnostics-viewport" style={styles.item}>
        Ekran alanı: {details.viewport}
      </Text>
      <Text testID="device-diagnostics-font-scale" style={styles.item}>
        Yazı ölçeği: {details.fontScale}
      </Text>
      <PosNotice
        palette={palette}
        testID="device-diagnostics-unverified"
        tone="caution"
        title="Cihaz bağlantıları doğrulanmadı"
        message="Barkod okuyucu, tartı, fiş yazıcı ve banka terminali için fiziksel test kanıtı yok."
      />
      <Text testID="device-diagnostics-scanner" style={styles.muted}>
        Barkod okuyucu: fiziksel okuma ve Enter testi yapılmadı
      </Text>
      <Text testID="device-diagnostics-printer" style={styles.muted}>
        Fiş yazıcı ve tartı: üretici adaptörü doğrulanmadı
      </Text>
      <Text testID="device-diagnostics-payment" style={styles.muted}>
        Ödeme terminali: sertifikalı bağlantı yok; tahsilat kapalı
      </Text>
      <Text testID="device-diagnostics-connection-help" style={styles.muted}>
        Backend HTTPS erişimini üstteki Bağlantı kontrolünden ayrıca doğrula.
        Ping sonucu terminal veya ödeme yetkisi vermez.
      </Text>
      <Text testID="device-diagnostics-privacy" style={styles.muted}>
        Bu bölüm kimlik, cihaz seri numarası, IP, token veya mağaza bilgisi toplamaz.
        Test veya cihaz komutu başlatmaz.
      </Text>
      <Pressable
        testID="device-diagnostics-share"
        accessibilityRole="button"
        accessibilityLabel="Tanılama özetini paylaş"
        accessibilityHint="Yalnızca işletim sistemi, uygulama ekran alanı ve yazı ölçeğini işletim sisteminin paylaşım menüsünde sunar"
        disabled={shareDisabled}
        accessibilityState={{disabled: shareDisabled}}
        onPress={() => {
          // Native can replay a handler captured while this button was
          // disabled. It must stay inert even after the first sheet closes.
          if (!shareDisabled) void shareSummary();
        }}
        style={[styles.shareButton, shareDisabled && styles.disabled]}>
        <Text style={styles.shareButtonText}>
          {busy ? 'Paylaşım menüsü açılıyor…' : 'Tanılama özetini paylaş'}
        </Text>
      </Pressable>
      {shareFailed ? (
        <PosNotice
          palette={palette}
          tone="caution"
          testID="device-diagnostics-share-error"
          title="Paylaşım açılamadı"
          message="Tanılama özetini paylaşma işlemi tamamlanamadı. İstersen yeniden deneyebilirsin."
        />
      ) : null}
    </View>
  );
}
