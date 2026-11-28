import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {space, type PosPalette} from '../../design-system/posTheme';
import {
  describeCashierScope,
  type CashierScopePresentation,
} from './cashierScopeModel';
import type {PosSessionSnapshot, PosStoreSelection} from './posSessionModel';

type Props = Readonly<{
  session: PosSessionSnapshot | null;
  selectedStore: PosStoreSelection | null;
  palette: PosPalette;
}>;

function stylesFor(p: PosPalette) {
  return StyleSheet.create({
    root: {marginTop: space.sm, gap: space.xs},
    row: {flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg,
      rowGap: space.xs, alignItems: 'center'},
    headline: {fontSize: 13, fontWeight: '700', color: p.ink},
    label: {color: p.muted, fontSize: 13, fontWeight: '600'},
    warning: {color: p.caution, fontWeight: '700', fontSize: 13},
  });
}

/** Presentation only: never implies device pairing or financial readiness. */
export default function CashierScopeStrip({session, selectedStore, palette}: Props) {
  const state: CashierScopePresentation = describeCashierScope(session, selectedStore);
  const s = stylesFor(palette);
  return (
    <View testID="cashier-scope-strip" style={s.root}>
      <Text testID="cashier-scope-headline" style={s.headline}>
        {state.headline}
      </Text>
      {state.status === 'STORE_SELECTED' ? (
        <View style={s.row}>
          <Text testID="cashier-scope-name" style={s.label} numberOfLines={2}>
            {state.cashier}
          </Text>
          <Text testID="cashier-scope-store" style={s.label} numberOfLines={2}>
            {state.merchantStore}
          </Text>
          <Text testID="cashier-scope-role" style={s.label}>
            {state.role}
          </Text>
        </View>
      ) : null}
      <Text testID="cashier-scope-terminal" style={s.warning}>
        {state.terminal}
      </Text>
    </View>
  );
}
