import React, {forwardRef} from 'react';
import {StyleSheet, TextInput} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';

type Props = Readonly<{
  palette: PosPalette;
  value: string;
  onChangeText(value: string): void;
  onSubmit(): void;
  showSoftInputOnFocus?:boolean;
}>;

/**
 * Presentation-only input for keyboard-wedge barcode scanners.
 * The parent owns scope, terminal authorization, focus timing, pending
 * requests and basket mutation. A native scanner SDK is not connected here.
 */
const CatalogBarcodeInput = forwardRef<React.ComponentRef<typeof TextInput>, Props>(
  function CatalogBarcodeInput({palette, value, onChangeText, onSubmit,showSoftInputOnFocus=true}, ref) {
    const styles = StyleSheet.create({
      input: {
        minHeight: layoutTokens.minTouchTarget,
        backgroundColor: palette.canvas,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: palette.border,
        paddingHorizontal: space.md,
        color: palette.ink,
        fontSize: 16,
      },
    });

    return (
      <TextInput
        testID="catalog-barcode-input"
        ref={ref}
        submitBehavior="submit"
        returnKeyType="done"
        accessibilityLabel="Ürün barkodu"
        style={styles.input}
        value={value}
        showSoftInputOnFocus={showSoftInputOnFocus}
        onChangeText={onChangeText}
        placeholder="Barkod gir veya klavye tarayıcısıyla okut"
        placeholderTextColor={palette.muted}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={64}
        onSubmitEditing={onSubmit}
      />
    );
  },
);

export default CatalogBarcodeInput;
