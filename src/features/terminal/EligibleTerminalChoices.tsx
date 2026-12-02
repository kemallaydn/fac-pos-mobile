import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import type {EligiblePosTerminal} from '../../infrastructure/http/PosApiClient';

type Props = Readonly<{
  palette: PosPalette;
  terminals: readonly EligiblePosTerminal[];
  selectedTerminalId: string;
  containerTestID: string;
  choiceTestIDPrefix: string;
  variant: 'catalog' | 'price-lookup';
  onSelect(terminal: EligiblePosTerminal): void;
}>;

/**
 * A visual selector for server-provided terminal candidates ONLY.
 * Authentication, selected store validation, request cancellation and
 * terminal authorization remain in each caller and the server use case.
 * A listed candidate is not a bound device or payment-ready terminal.
 */
export default function EligibleTerminalChoices({
  palette, terminals, selectedTerminalId, containerTestID,
  choiceTestIDPrefix, variant, onSelect,
}: Props) {
  const catalog = variant === 'catalog';
  const s = StyleSheet.create({
    container: {gap: catalog ? 0 : space.sm},
    label: {
      color: palette.ink,
      fontWeight: '700',
      fontSize: catalog ? undefined : 15,
      marginTop: catalog ? space.lg : 0,
      marginBottom: catalog ? space.sm : 0,
    },
    button: {
      minHeight: layoutTokens.minTouchTarget,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surfaceAlt,
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: catalog ? space.md : 0,
      padding: catalog ? undefined : space.md,
      paddingHorizontal: catalog ? space.md : undefined,
    },
    buttonText: {
      color: palette.ink,
      fontWeight: '800',
      fontSize: 15,
    },
    selectedCatalog: {borderColor: palette.accent},
  });

  return (
    <View testID={containerTestID} style={s.container}>
      <Text style={s.label}>Terminal seç</Text>
      {terminals.map(terminal => {
        const selected = terminal.id === selectedTerminalId;
        return (
          <Pressable
            key={terminal.id}
            testID={choiceTestIDPrefix + terminal.id}
            accessibilityRole="radio"
            accessibilityState={{checked: selected}}
            accessibilityLabel={'Terminal ' + terminal.code}
            onPress={() => onSelect(terminal)}
            style={[s.button, catalog && selected && s.selectedCatalog]}>
            <Text style={s.buttonText}>
              {terminal.code + (selected ? ' · SEÇİLİ' : '')}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
