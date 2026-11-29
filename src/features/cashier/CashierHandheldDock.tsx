import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  catalogDraftItemCount,
  type CatalogDraftLine,
} from '../catalog/catalogDraftModel';
import PosActionButton from '../../design-system/components/PosActionButton';

type Props = Readonly<{
  palette: PosPalette;
  lines: readonly CatalogDraftLine[];
  scoped: boolean;
}>;

const UNPRICED_A11Y =
  'Ödenecek tutar: Kullanılamıyor. Fiyat, KDV, stok ve terminal onayı ' +
  'henüz doğrulanmadı. Tahsilat kapalı.';

/**
 * Compact sticky phone presentation ONLY, not a second basket or quote.
 * The app shell owns positioning, authorized session and the real draft.
 * A draft identity may never create a trusted amount or payment permission.
 */
export default function CashierHandheldDock({palette, lines, scoped}: Props) {
  const visibleLines = scoped ? lines : [];
  const totalQuantity = catalogDraftItemCount(visibleLines);
  const styles = StyleSheet.create({
    dock: {
      width: '100%',
      backgroundColor: palette.surface,
      borderTopColor: palette.border,
      borderTopWidth: 1,
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
      gap: space.sm,
    },
    metrics: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: space.sm,
    },
    metric: {color: palette.ink, fontWeight: '700', fontSize: 13},
    warning: {
      borderRadius: 8,
      backgroundColor: palette.cautionSoft,
      paddingHorizontal: space.sm,
      paddingVertical: space.xs,
      color: palette.caution,
      fontWeight: '800',
      fontSize: 14,
      lineHeight: 21,
    },
    // Payment stays present and physically touch-sized but never actionable.
    action: {minHeight: layoutTokens.minTouchTarget},
  });

  return (
    <View
      testID="cashier-handheld-dock"
      style={styles.dock}
      accessible={false}>
      <View style={styles.metrics}>
        <Text testID="cashier-line-count" style={styles.metric}>
          Ürün satırı: {visibleLines.length}
        </Text>
        <Text testID="cashier-quantity-count" style={styles.metric}>
          Toplam adet: {totalQuantity}
        </Text>
      </View>
      <Text
        testID="cashier-amount-unavailable"
        accessibilityLabel={UNPRICED_A11Y}
        accessibilityRole="text"
        style={styles.warning}>
        Ödenecek tutar: Kullanılamıyor
      </Text>
      <View style={styles.action}>
        <PosActionButton
          testID="cashier-payment-disabled"
          palette={palette}
          label="Ödeme henüz kullanılamıyor"
          accessibilityLabel="Ödeme yapılamaz, fiyat ve terminal doğrulaması bekleniyor"
          disabled={true}
        />
      </View>
    </View>
  );
}
