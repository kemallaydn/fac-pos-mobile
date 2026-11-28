import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {space, type PosPalette} from '../posTheme';

export type PosEmptyStateProps = Readonly<{
  palette: PosPalette;
  textTestID: string;
  message: string;
  variant: 'empty' | 'restricted';
}>;

/**
 * Pure presentation for a missing list or a scope-restricted view.
 * This component never reads session data or assumes a zero-price sale.
 * textTestID is intentionally on the native Text only so legacy testIDs
 * and accessibility-label assertions do not get duplicate host wrappers.
 */
export default function PosEmptyState({
  palette, textTestID, message, variant,
}: PosEmptyStateProps) {
  const restricted = variant === 'restricted';
  const styles = StyleSheet.create({
    surface: {
      padding: space.md,
      borderRadius: 10,
      backgroundColor: restricted ? palette.cautionSoft : palette.surfaceAlt,
    },
    message: {
      color: restricted ? palette.caution : palette.muted,
      fontSize: 13,
      lineHeight: 20,
    },
  });
  return (
    <View style={styles.surface} accessible={false}>
      <Text
        testID={textTestID}
        accessibilityRole="text"
        accessibilityLabel={message}
        style={styles.message}>
        {message}
      </Text>
    </View>
  );
}
