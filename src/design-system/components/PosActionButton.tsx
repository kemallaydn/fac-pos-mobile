import React from 'react';
import {Pressable, StyleSheet, Text} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../posTheme';

type BaseProps = Readonly<{
  label: string;
  palette: PosPalette;
  testID: string;
  accessibilityLabel: string;
  accessibilityHint?: string;
  variant?: 'primary' | 'secondary';
}>;

/**
 * POS-DS-001: accessible touch action. A disabled operation cannot be wired
 * to a handler accidentally, even if a future screen reuses the component.
 * No payment or device readiness is inferred from the visual variant.
 */
export type PosActionButtonProps = BaseProps & (
  | Readonly<{disabled: true; onPress?: never}>
  | Readonly<{disabled?: false; onPress: () => void}>
);

export default function PosActionButton(props: PosActionButtonProps) {
  const disabled = props.disabled === true;
  const primary = props.variant === 'primary';
  const styles = StyleSheet.create({
    base: {
      minHeight: layoutTokens.minTouchTarget,
      justifyContent: 'center',
      alignItems: 'center',
      borderRadius: 10,
      borderWidth: 1,
      borderColor: primary ? props.palette.accent : props.palette.border,
      backgroundColor: primary ? props.palette.accent : props.palette.surfaceAlt,
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
    },
    disabled: {opacity: 0.65},
    text: {
      color: primary ? props.palette.surface : props.palette.ink,
      fontWeight: '700',
      fontSize: 15,
      textAlign: 'center',
    },
  });
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel}
      accessibilityHint={props.accessibilityHint}
      accessibilityState={{disabled}}
      disabled={disabled}
      onPress={disabled ? undefined : props.onPress}
      style={[styles.base, disabled && styles.disabled]}>
      <Text style={styles.text}>{props.label}</Text>
    </Pressable>
  );
}
