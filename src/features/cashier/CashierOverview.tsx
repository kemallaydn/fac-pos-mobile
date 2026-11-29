import React from 'react';
import {recentCashierLines} from './recentCashierLines';
import {StyleSheet, Text, View} from 'react-native';
import {catalogDraftItemCount, type CatalogDraftLine} from '../catalog/catalogDraftModel';
import {space, type PosPalette} from '../../design-system/posTheme';
import PosActionButton from '../../design-system/components/PosActionButton';
import PosNotice from '../../design-system/components/PosNotice';
import PosEmptyState from '../../design-system/components/PosEmptyState';

type Props = Readonly<{
  lines: readonly CatalogDraftLine[];
  palette: PosPalette;
  tablet: boolean;
  scoped: boolean;
  /** Handheld scroll content keeps recent identities; bottom dock owns money status. */
  variant?: 'full' | 'recent-only';
}>;

/**
 * Identity-only cashier overview. No quote, payment, fiscal or terminal status
 * can be derived from a barcode draft. No HTTP/SDK/journal hooks exist here.
 */
export default function CashierOverview({lines, palette, scoped, variant = 'full'}: Props) {
  const recentOnly = variant === 'recent-only';
  const visibleLines = scoped ? lines : [];
  const totalQuantity = catalogDraftItemCount(visibleLines);
  const recent = recentCashierLines(visibleLines, scoped);
  const styles = StyleSheet.create({
    panel: {
      width: '100%',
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
      backgroundColor: palette.surfaceAlt, gap: space.xs, minWidth: 0},
    recentName: {color: palette.ink, fontWeight: '700', fontSize: 14,
      flexShrink: 1},
    recentDetail: {color: palette.muted, fontSize: 12,
      flexShrink: 1},
  });
  return (
    <View testID="cashier-overview" style={styles.panel} accessible={false}>
      {!recentOnly ? (
        <>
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
        </>
      ) : null}
      <View testID="cashier-recent-group" style={styles.recentGroup}>
        <Text style={styles.recentHeading}>Son ürünler · fiyatsız liste</Text>
        {recent.length === 0 ? (
          <PosEmptyState
            palette={palette}
            textTestID="cashier-recent-empty"
            variant={scoped ? 'empty' : 'restricted'}
            message={scoped
              ? 'Ürün ekledikçe son okutulanlar burada görünür.'
              : 'Ürünleri görmek için yetkili mağaza oturumu gerekli.'}
          />
        ) : recent.map(line => (
          <View key={line.barcode} testID={'cashier-recent-' + line.barcode}
            style={styles.recentItem}
            accessible={true}
            accessibilityRole="text"
            accessibilityLabel={line.description + ', adet ' + line.quantity +
              ', barkod ' + line.barcode + '. Fiyat doğrulanmadı.'}>
            <Text style={styles.recentName}>
              {line.description}
            </Text>
            <Text style={styles.recentDetail}>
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
      {!recentOnly ? (
        <>
          <PosNotice
            testID="cashier-amount-unavailable"
            palette={palette}
            tone="caution"
            title="Ödenecek tutar: Kullanılamıyor"
            message="Fiyat, KDV, stok ve terminal onayı henüz doğrulanmadı. Tahsilat kapalı."
          />
          <PosActionButton
            testID="cashier-payment-disabled"
            palette={palette}
            label="Ödeme henüz kullanılamıyor"
            accessibilityLabel="Ödeme yapılamaz, fiyat ve terminal doğrulaması bekleniyor"
            disabled={true}
          />
        </>
      ) : null}
    </View>
  );
}
