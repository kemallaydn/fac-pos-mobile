import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {space, type PosPalette} from '../../design-system/posTheme';
import type {CatalogDraftLine} from './catalogDraftModel';
import QuantityEditor from './QuantityEditor';
import CatalogBasketQuantityActions from './CatalogBasketQuantityActions';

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
  });

  return (
    <View testID={'basket-line-' + line.barcode} style={styles.card}>
      <Text style={styles.title}>{line.description}</Text>
      <Text style={styles.detail}>{line.stockCode + ' · ' + line.barcode}</Text>
      <CatalogBasketQuantityActions
        line={line} palette={palette} onQuantity={onQuantity}
      />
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
