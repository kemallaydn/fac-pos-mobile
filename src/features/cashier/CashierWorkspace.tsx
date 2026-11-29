import React, {type ReactNode} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {space, type PosPalette} from '../../design-system/posTheme';
import PosActionButton from '../../design-system/components/PosActionButton';
import type {CatalogDraftLine} from '../catalog/catalogDraftModel';
import CashierOverview from './CashierOverview';
import CashierIdentityDraftStatusHeader from './CashierIdentityDraftStatusHeader';

export type CashierLayoutMode =
  | 'handheld' | 'stacked-tablet' | 'split-tablet' | 'wide-tablet';

/**
 * Tablet navigation reserves 236dp, with another 48dp of content padding.
 * A 768dp tablet is therefore too narrow for three usable cashier columns.
 * These are presentation breakpoints only: no store or transaction authority.
 */
export function getCashierLayoutMode(
  viewportWidth: number, tablet: boolean,
): CashierLayoutMode {
  if (!tablet || !Number.isFinite(viewportWidth)) return 'handheld';
  if (viewportWidth >= 1280) return 'wide-tablet';
  if (viewportWidth >= 1100) return 'split-tablet';
  return 'stacked-tablet';
}

type Props = Readonly<{
  palette: PosPalette;
  viewportWidth: number;
  tablet: boolean;
  scoped: boolean;
  lines: readonly CatalogDraftLine[];
  /** When phone has a pinned status dock, keep only recent products inline. */
  inlineSummaryMode?: 'full' | 'recent-only';
  onOpenPriceLookup(): void;
  children: ReactNode;
}>;

/**
 * Market-first safe composition of an EXISTING identity-only scanner/basket
 * and an unavailable-payment overview. No duplicated basket/quote state.
 * No fake category list or financial affordances are introduced.
 */
export default function CashierWorkspace({
  palette, viewportWidth, tablet, scoped, lines,
  inlineSummaryMode = 'full', onOpenPriceLookup, children,
}: Props) {
  const mode = getCashierLayoutMode(viewportWidth, tablet);
  const wide = mode === 'wide-tablet';
  const split = mode === 'split-tablet';
  const columns = wide || split;
  const styles = StyleSheet.create({
    workspace: {
      width: '100%',
      flexDirection: columns ? 'row' : 'column',
      alignItems: 'stretch',
      gap: space.lg,
    },
    shortcuts: {
      flex: 0.22,
      minWidth: 0,
      padding: space.lg,
      gap: space.md,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surface,
    },
    shortcutTitle: {fontSize: 17, fontWeight: '800', color: palette.ink},
    shortcutNote: {fontSize: 13, color: palette.muted, lineHeight: 20},
    catalog: {
      flex: wide ? 0.48 : split ? 1 : undefined,
      width: columns ? undefined : '100%',
      minWidth: 0,
    },
    summary: {
      flex: wide ? 0.30 : undefined,
      width: split ? 260 : columns ? undefined : '100%',
      minWidth: 0,
    },
  });

  return (
    <>
      <CashierIdentityDraftStatusHeader
        palette={palette} scoped={scoped} lines={lines}
      />
      <View testID="cashier-workspace" style={styles.workspace}>
        {wide ? (
          <View testID="cashier-shortcuts" style={styles.shortcuts}>
            <Text style={styles.shortcutTitle}>Hızlı erişim</Text>
            <PosActionButton
              testID="cashier-price-lookup-shortcut"
              palette={palette}
              label="Fiyat Gör"
              accessibilityLabel="Fiyat Gör ekranına geç"
              accessibilityHint="Fiyat doğrulaması henüz bağlı değil; ürün kimliği sorgulanır"
              onPress={onOpenPriceLookup}
            />
            <Text testID="cashier-categories-unavailable"
              style={styles.shortcutNote}>
              Kategoriler ve favoriler henüz bağlı değil.
              Barkod sorgusu için yetkili mağaza ve terminal gerekir.
            </Text>
          </View>
        ) : null}
        <View testID="cashier-catalog-column" style={styles.catalog}>
          {children}
        </View>
        <View testID="cashier-summary-column" style={styles.summary}>
          <CashierOverview
            palette={palette}
            tablet={tablet}
            scoped={scoped}
            lines={lines}
            variant={inlineSummaryMode}
          />
        </View>
      </View>
    </>
  );
}
