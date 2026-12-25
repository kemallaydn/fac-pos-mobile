import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {space, type PosPalette} from '../../design-system/posTheme';
import {draftLineFingerprint,type CashierDraftEvidence} from './cashierDraftEvidence';
import type {CatalogDraftLine} from '../catalog/catalogDraftModel';

type Props = Readonly<{
  palette: PosPalette;
  scoped: boolean;
  lines: readonly CatalogDraftLine[];
  evidence?: CashierDraftEvidence | null;
}>;

type IdentityListStatus = 'SCOPE_REQUIRED' | 'EMPTY' | 'LOCAL_ONLY' | 'CHECKING' | 'UNVERIFIED' | 'ACKNOWLEDGED' | 'DIRTY';

export function identityListStatus(
  scoped: boolean,
  lines: readonly CatalogDraftLine[],
  evidence?: CashierDraftEvidence | null,
): IdentityListStatus {
  if (!scoped) return 'SCOPE_REQUIRED';
  if (evidence?.kind==='CHECKING'||evidence?.kind==='UNVERIFIED') return evidence.kind;
  if (evidence?.kind==='ACKNOWLEDGED') return evidence.fingerprint===draftLineFingerprint(lines)?'ACKNOWLEDGED':'DIRTY';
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
  CHECKING:{label:'TASLAK DOĞRULANIYOR',detail:'Sunucu işlem sonucu bekleniyor. Satış veya ödeme onayı değildir.'},
  UNVERIFIED:{label:'TASLAK DOĞRULANAMADI',detail:'Son taslak işlemi doğrulanamadı. Mevcut ürün listesi korunuyor.'},
  ACKNOWLEDGED:{label:'KAYITLI FİYATSIZ TASLAK',detail:'Ürün listesi son doğrulanan sunucu taslağı ile aynı.'},
  DIRTY:{label:'KAYDEDİLMEMİŞ DEĞİŞİKLİKLER',detail:'Ürün listesi son doğrulanan sunucu taslağından farklı.'},
  LOCAL_ONLY: {
    label: 'GEÇİCİ ÜRÜN LİSTESİ',
    detail: 'Ürün kimlikleri yalnız liste görünümüdür. Kalıcı satış veya taslak kaydı doğrulanmadı.',
  },
} as const;

/**
 * LEG-028 is an identity-list state, NOT the old "SATIŞ" document header.
 * Saved evidence only comes from a scoped server acknowledgement. No sale
 * transaction ID, payment outcome, quote or provider readiness is inferred.
 */
export default function CashierIdentityDraftStatusHeader({
  palette, scoped, lines, evidence,
}: Props) {
  const state = identityListStatus(scoped, lines,evidence);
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
        accessibilityRole="text" accessibilityLiveRegion="polite">
        {status.label}
      </Text>
      <Text testID="cashier-draft-status-details" style={s.details}>
        {status.detail}
      </Text>
      {(state==='ACKNOWLEDGED'||state==='DIRTY')&&evidence?.kind==='ACKNOWLEDGED'?(
        <Text testID="cashier-draft-short-reference" style={s.details}>{'Taslak: '+evidence.shortId+' · Sürüm: '+evidence.version+' · UNPRICED'}</Text>
      ):null}
      <Text testID="cashier-draft-sale-unstarted" style={s.notice}>
        Satış başlatılmadı · Ödeme kapalı
      </Text>
    </View>
  );
}
