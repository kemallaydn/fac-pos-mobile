import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import type {CatalogDraftLine} from './catalogDraftModel';
import QuantityEditor from './QuantityEditor';

type Props = Readonly<{
  line: CatalogDraftLine;
  palette: PosPalette;
  onQuantity(barcode: string, quantity: number): void;
}>;

/**
 * Identity-only draft row; caller owns authorized store scope, original basket,
 * quantity rules, clear/undo and persistence decisions. No price or sale here.
 */
export default function CatalogBasketLine({line, palette, onQuantity}: Props) {
  const styles = StyleSheet.create({
    card: {
      backgroundColor: palette.surface,
      borderColor: palette.border,
      borderWidth: 1,
      borderRadius: 16,
      padding: space.lg,
      marginTop: space.md,
    },
    title: {color: palette.ink, fontSize: 16, fontWeight: '700'},
    detail: {
      color: palette.muted, fontSize: 14, lineHeight: 21, marginTop: space.sm,
    },
    row: {
      flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap',
    },
    action: {
      minHeight: layoutTokens.minTouchTarget,
      minWidth: layoutTokens.minTouchTarget,
      justifyContent: 'center', alignItems: 'center',
      backgroundColor: palette.surfaceAlt, borderRadius: 10,
      borderWidth: 1, borderColor: palette.border,
    },
    actionText: {color: palette.ink, fontSize: 17, fontWeight: '800'},
    disabled: {opacity: 0.45},
  });

  return (
    <View testID={'basket-line-' + line.barcode} style={styles.card}>
      <Text style={styles.title}>{line.description}</Text>
      <Text style={styles.detail}>{line.stockCode + ' · ' + line.barcode}</Text>
      <View style={styles.row}>
        <Pressable
          testID={'basket-minus-' + line.barcode}
          accessibilityRole="button"
          accessibilityLabel={line.quantity === 1
            ? line.description + ' son adedi kaldır, ürünü listeden sil'
            : line.description + ' adedi azalt, mevcut adet ' + line.quantity}
          onPress={() => onQuantity(line.barcode, line.quantity - 1)}
          style={styles.action}>
          <Text style={styles.actionText}>−</Text>
        </Pressable>
        <Text style={styles.actionText}
          accessibilityLabel={line.description + ', adet ' + line.quantity}>
          {line.quantity}
        </Text>
        <Pressable
          testID={'basket-plus-' + line.barcode}
          accessibilityRole="button"
          accessibilityLabel={line.description + ' adedi artır, mevcut adet ' + line.quantity}
          accessibilityState={{disabled: line.quantity >= 999}}
          disabled={line.quantity >= 999}
          onPress={() => onQuantity(line.barcode, line.quantity + 1)}
          style={[styles.action, line.quantity >= 999 && styles.disabled]}>
          <Text style={styles.actionText}>+</Text>
        </Pressable>
        <Pressable
          testID={'basket-remove-' + line.barcode}
          accessibilityRole="button"
          accessibilityLabel={line.description + ' ürününü listeden kaldır'}
          accessibilityHint="Geçici ürün listesinden kaldırır; kayıtlı satışı veya ödemeyi iptal etmez"
          onPress={() => onQuantity(line.barcode, 0)}
          style={[styles.action, {paddingHorizontal: space.md}]}>
          <Text style={styles.actionText}>Kaldır</Text>
        </Pressable>
      </View>
      <QuantityEditor
        palette={palette}
        barcode={line.barcode}
        description={line.description}
        quantity={line.quantity}
        onQuantity={quantity => onQuantity(line.barcode, quantity)}
      />
    </View>
  );
}
