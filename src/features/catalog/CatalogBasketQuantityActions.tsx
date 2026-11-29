import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import type {CatalogDraftLine} from './catalogDraftModel';

type Props = Readonly<{
  line: CatalogDraftLine;
  palette: PosPalette;
  onQuantity(barcode: string, quantity: number): void;
}>;

/** Stateless, identity-only basket quantity controls. Never a sale or quote. */
export default function CatalogBasketQuantityActions({
  line, palette, onQuantity,
}: Props) {
  const styles = StyleSheet.create({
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
    <View testID={'basket-quantity-actions-' + line.barcode} style={styles.row}>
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
        onPress={() => {
          // Do not emit an impossible update from a delayed disabled press.
          if (line.quantity < 999) onQuantity(line.barcode, line.quantity + 1);
        }}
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
  );
}
