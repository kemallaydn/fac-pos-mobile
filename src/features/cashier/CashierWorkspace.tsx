import React, {type ReactNode} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import PosActionButton from '../../design-system/components/PosActionButton';
import type {CatalogDraftLine} from '../catalog/catalogDraftModel';
import CashierOverview from './CashierOverview';
import type {CashierDraftEvidence} from './cashierDraftEvidence';
import CashierIdentityDraftStatusHeader from './CashierIdentityDraftStatusHeader';

export type CashierLayoutMode =
  | 'handheld' | 'stacked-tablet' | 'split-tablet' | 'wide-tablet';

/**
 * Work with the *usable* tablet body, not just the device width. The 236dp
 * sidebar and 48dp horizontal padding reduce width, and the app also caps
 * content at 980dp. At large Android text scale, preserve usable controls by
 * collapsing 3 -> 2 -> 1 columns instead of squeezing a fixed summary rail.
 * The default 1x font keeps all existing 768/1100/1280 breakpoints exactly.
 * This is presentation only, never payment or terminal authority.
 */
export function getCashierLayoutMode(
  viewportWidth: number, tablet: boolean, fontScale = 1,
): CashierLayoutMode {
  if (!tablet || !Number.isFinite(viewportWidth) ||
      !Number.isFinite(fontScale) || viewportWidth <= 0 || fontScale <= 0) {
    return 'handheld';
  }
  if (viewportWidth < 1100) return 'stacked-tablet';
  const tabletChromeWidth = layoutTokens.sidebarWidth + space.xl * 2;
  const usableContentWidth = Math.min(
    layoutTokens.maxContentWidth, Math.max(0, viewportWidth - tabletChromeWidth));
  const textScaledContentWidth = usableContentWidth / Math.max(1, fontScale);
  const splitMinimum = 1100 - tabletChromeWidth;
  if (viewportWidth >= 1280 &&
      textScaledContentWidth >= layoutTokens.maxContentWidth) return 'wide-tablet';
  if (textScaledContentWidth >= splitMinimum) return 'split-tablet';
  return 'stacked-tablet';
}

type Props = Readonly<{
  palette: PosPalette;
  viewportWidth: number;
  tablet: boolean;
  fontScale?: number;
  scoped: boolean;
  lines: readonly CatalogDraftLine[];
  draftEvidence?:CashierDraftEvidence | null;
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
  palette, viewportWidth, tablet, fontScale = 1, scoped, lines,
  inlineSummaryMode = 'full', onOpenPriceLookup, children,draftEvidence,
}: Props) {
  const mode = getCashierLayoutMode(viewportWidth, tablet, fontScale);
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
        palette={palette} scoped={scoped} lines={lines} evidence={draftEvidence}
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
