import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {space, type PosPalette} from '../../design-system/posTheme';
import type {CatalogDraftLine} from '../catalog/catalogDraftModel';

type Props = Readonly<{
  palette: PosPalette;
  scoped: boolean;
  lines: readonly CatalogDraftLine[];
}>;

type IdentityListStatus = 'SCOPE_REQUIRED' | 'EMPTY' | 'LOCAL_ONLY';

export function identityListStatus(
  scoped: boolean,
  lines: readonly CatalogDraftLine[],
): IdentityListStatus {
  if (!scoped) return 'SCOPE_REQUIRED';
  return lines.length > 0 ? 'LOCAL_ONLY' : 'EMPTY';
}

const STATUSES = {
  SCOPE_REQUIRED: {
    label: 'OTURUM GEREKLİ',
    detail: 'Yetkili mağaza seçilmedi. Önceki ürün listesi gösterilmez.',
  },
  EMPTY: {
    label: 'BOŞ ÜRÜN LİSTESİ',
    detail: 'Henüz ürün eklenmedi. Sunucuda kayıtlı satış kimliği yok.',
  },
  LOCAL_ONLY: {
    label: 'GEÇİCİ ÜRÜN LİSTESİ',
    detail: 'Ürün kimlikleri yalnız liste görünümüdür. Kalıcı satış veya taslak kaydı doğrulanmadı.',
  },
} as const;

/**
 * LEG-028 is an identity-list state, NOT the old "SATIŞ" document header.
 * No transaction ID, saved-draft state, payment outcome, quote or provider
 * readiness can be inferred from a volatile basket or a valid POS session.
 */
export default function CashierIdentityDraftStatusHeader({
  palette, scoped, lines,
}: Props) {
  const state = identityListStatus(scoped, lines);
  const status = STATUSES[state];
  const s = StyleSheet.create({
    container: {
      backgroundColor: palette.surfaceAlt,
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: 12,
      paddingHorizontal: space.lg,
      paddingVertical: space.md,
      gap: space.xs,
      marginBottom: space.md,
    },
    heading: {fontWeight: '800', color: palette.ink, fontSize: 16},
    status: {fontWeight: '800', color: palette.caution, fontSize: 13},
    details: {color: palette.muted, fontSize: 13, lineHeight: 20},
    notice: {color: palette.ink, fontWeight: '700', fontSize: 13},
  });

  return (
    <View testID="cashier-draft-status-header" style={s.container}>
      <Text testID="cashier-draft-status-heading"
        accessibilityRole="header" style={s.heading}>
        Kasa · ürün kimliği listesi
      </Text>
      <Text testID="cashier-draft-status-label" style={s.status}
        accessibilityRole="text">
        {status.label}
      </Text>
      <Text testID="cashier-draft-status-details" style={s.details}>
        {status.detail}
      </Text>
      <Text testID="cashier-draft-sale-unstarted" style={s.notice}>
        Satış başlatılmadı · Ödeme kapalı
      </Text>
    </View>
  );
}
