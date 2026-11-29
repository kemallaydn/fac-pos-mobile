import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {space, type PosPalette} from '../../design-system/posTheme';
import PosNotice from '../../design-system/components/PosNotice';
import {
  describeReceiptOutcome,
  type ReceiptOutcomeEvidence,
} from './receiptOutcomeModel';

type Props = Readonly<{
  palette: PosPalette;
  evidence?: ReceiptOutcomeEvidence | null;
}>;

/**
 * Source-only, read-only receipt state preview. NOT mounted in the live POS.
 * Never clears a basket, delivers a receipt or sends a provider request.
 */
export default function ReceiptOutcomePreview({palette, evidence}: Props) {
  const state = describeReceiptOutcome(evidence);
  const styles = StyleSheet.create({
    container: {
      padding: space.lg,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surface,
    },
    heading: {
      color: palette.ink,
      fontSize: 18,
      fontWeight: '800',
      marginBottom: space.md,
    },
    disclaimer: {
      color: palette.muted,
      marginTop: space.md,
      fontSize: 14,
      lineHeight: 22,
    },
  });

  return (
    <View
      testID="receipt-outcome-preview"
      accessibilityLabel="Örnek fiş sonucu, gerçek finansal belge değil"
      style={styles.container}>
      <Text accessibilityRole="header" style={styles.heading}>
        İşlem ve fiş durumu
      </Text>
      <PosNotice
        testID="receipt-outcome-status"
        palette={palette}
        tone={state.tone}
        title={state.title}
        message={state.message}
      />
      <Text style={styles.disclaimer} testID="receipt-outcome-disclaimer">
        Salt okunur tasarım örneği. Canlı ödeme, mali fiş, QR, yazdırma,
        SMS, e-posta ve işlem tekrarı kapalıdır.
      </Text>
    </View>
  );
}
