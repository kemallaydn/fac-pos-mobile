import React from 'react';
import {Platform, StyleSheet, Text, useWindowDimensions, View} from 'react-native';
import {space, type PosPalette} from '../../design-system/posTheme';
import PosNotice from '../../design-system/components/PosNotice';
import {describePublicDeviceMetrics} from './deviceDiagnosticsModel';

type Props = Readonly<{palette: PosPalette}>;

/**
 * Read-only public device support information.
 * An OS/browser viewport is NOT proof of any attached scanner, payment
 * terminal or printer; never call native vendor menus from this screen.
 */
export default function DeviceDiagnosticsPanel({palette}: Props) {
  const {width, height, fontScale} = useWindowDimensions();
  const details = describePublicDeviceMetrics({
    os: Platform.OS,
    osVersion: Platform.Version,
    width,
    height,
    fontScale,
  });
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
    </View>
  );
}
