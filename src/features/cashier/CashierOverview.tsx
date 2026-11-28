import React from 'react';
import {recentCashierLines} from './recentCashierLines';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {catalogDraftItemCount, type CatalogDraftLine} from '../catalog/catalogDraftModel';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';

type Props = Readonly<{
  lines: readonly CatalogDraftLine[];
  palette: PosPalette;
  tablet: boolean;
  scoped: boolean;
}>;

/**
 * Identity-only cashier overview. No quote, payment, fiscal or terminal status
 * can be derived from a barcode draft. No HTTP/SDK/journal hooks exist here.
 */
export default function CashierOverview({lines, palette, tablet, scoped}: Props) {
  const visibleLines = scoped ? lines : [];
  const totalQuantity = catalogDraftItemCount(visibleLines);
  const recent = recentCashierLines(visibleLines, scoped);
  const styles = StyleSheet.create({
    panel: {
      width: tablet ? 260 : '100%',
      borderRadius: 16,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surface,
      padding: space.lg,
      gap: space.md,
    },
    heading: {fontSize: 19, fontWeight: '800', color: palette.ink},
    scope: {color: palette.muted, lineHeight: 20, fontSize: 13},
    count: {color: palette.ink, fontSize: 17, fontWeight: '700'},
    recentGroup: {gap: space.sm, borderTopWidth: 1, borderTopColor: palette.border,
      paddingTop: space.md},
    recentHeading: {color: palette.ink, fontWeight: '800', fontSize: 15},
    recentItem: {padding: space.sm, borderRadius: 10,
      backgroundColor: palette.surfaceAlt, gap: space.xs},
    recentName: {color: palette.ink, fontWeight: '700', fontSize: 14},
    recentDetail: {color: palette.muted, fontSize: 12},
    recentEmpty: {color: palette.muted, fontSize: 13, lineHeight: 20},
    amount: {
      padding: space.md,
      backgroundColor: palette.cautionSoft,
      borderRadius: 10,
    },
    amountTitle: {color: palette.caution, fontSize: 15, fontWeight: '800'},
    amountHint: {color: palette.caution, lineHeight: 21, marginTop: space.xs},
    action: {
      minHeight: layoutTokens.minTouchTarget,
      justifyContent: 'center',
      alignItems: 'center',
      borderRadius: 10,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surfaceAlt,
      paddingHorizontal: space.md,
      opacity: 0.65,
    },
    actionText: {color: palette.ink, fontSize: 15, fontWeight: '700'},
  });
  return (
    <View testID="cashier-overview" style={styles.panel} accessible={false}>
      <Text style={styles.heading}>Kasa özeti</Text>
      <Text testID="cashier-line-count" style={styles.count}>
        Ürün satırı: {visibleLines.length}
      </Text>
      <Text testID="cashier-quantity-count" style={styles.count}>
        Toplam adet: {totalQuantity}
      </Text>
      <Text style={styles.scope}>
        {scoped
          ? 'Ürün kimlikleri doğrulanabilir, fakat bu liste fiyatlı bir satış değildir.'
          : 'Ürün eklemek için oturum aç ve yetkili mağazanı seç.'}
      </Text>
      <View testID="cashier-recent-group" style={styles.recentGroup}>
        <Text style={styles.recentHeading}>Son ürünler · fiyatsız liste</Text>
        {recent.length === 0 ? (
          <Text testID="cashier-recent-empty" style={styles.recentEmpty}>
            {scoped
              ? 'Ürün ekledikçe son okutulanlar burada görünür.'
              : 'Ürünleri görmek için yetkili mağaza oturumu gerekli.'}
          </Text>
        ) : recent.map(line => (
          <View key={line.barcode} testID={'cashier-recent-' + line.barcode}
            style={styles.recentItem}>
            <Text style={styles.recentName} numberOfLines={2}>
              {line.description}
            </Text>
            <Text style={styles.recentDetail} numberOfLines={2}>
              {'Adet: ' + line.quantity + ' · Barkod: ' + line.barcode}
            </Text>
          </View>
        ))}
        {scoped && visibleLines.length > 4 ? (
          <Text testID="cashier-recent-more" style={styles.recentDetail}>
            {'+' + (visibleLines.length - 4) + ' ürün satırı daha'}
          </Text>
        ) : null}
      </View>
      <View testID="cashier-amount-unavailable" style={styles.amount}>
        <Text style={styles.amountTitle}>Ödenecek tutar: Kullanılamıyor</Text>
        <Text style={styles.amountHint}>
          Fiyat, KDV, stok ve terminal onayı henüz doğrulanmadı. Tahsilat kapalı.
        </Text>
      </View>
      <Pressable
        testID="cashier-payment-disabled"
        accessibilityRole="button"
        accessibilityLabel="Ödeme yapılamaz, fiyat ve terminal doğrulaması bekleniyor"
        accessibilityState={{disabled: true}}
        disabled={true}
        style={styles.action}>
        <Text style={styles.actionText}>Ödeme henüz kullanılamıyor</Text>
      </Pressable>
    </View>
  );
}
