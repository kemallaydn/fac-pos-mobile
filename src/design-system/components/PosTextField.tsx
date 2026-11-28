import React from 'react';
import {StyleSheet, TextInput, type TextInputProps} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../posTheme';

type InputOptions = Pick<TextInputProps,
  'autoCapitalize' | 'autoCorrect' | 'keyboardType' | 'maxLength' |
  'placeholder' | 'returnKeyType' | 'onSubmitEditing'>;

export type PosTextFieldProps = Readonly<{
  palette: PosPalette;
  testID: string;
  accessibilityLabel: string;
  accessibilityHint?: string;
  value: string;
  onChangeText(value: string): void;
  editable?: boolean;
}> & InputOptions;

/**
 * POS-DS-002: presentation-only controlled text input.
 * It never validates credentials, trusts a URL or scans a barcode on its own.
 * Semantic colors and touch target are shared across phone/tablet layouts.
 */
export default function PosTextField({
  palette, testID, accessibilityLabel, accessibilityHint,
  value, onChangeText, editable = true, placeholder,
  autoCapitalize, autoCorrect, keyboardType, maxLength,
  returnKeyType, onSubmitEditing,
}: PosTextFieldProps) {
  const styles = StyleSheet.create({
    input: {
      minHeight: layoutTokens.minTouchTarget,
      paddingHorizontal: space.md,
      paddingVertical: space.sm,
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: 10,
      color: palette.ink,
      backgroundColor: palette.canvas,
      fontSize: 15,
    },
  });
  return (
    <TextInput
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{disabled: !editable}}
      value={value}
      onChangeText={onChangeText}
      editable={editable}
      placeholder={placeholder}
      placeholderTextColor={palette.muted}
      autoCapitalize={autoCapitalize}
      autoCorrect={autoCorrect}
      keyboardType={keyboardType}
      maxLength={maxLength}
      returnKeyType={returnKeyType}
      onSubmitEditing={onSubmitEditing}
      style={styles.input}
    />
  );
}
