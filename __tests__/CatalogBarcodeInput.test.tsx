import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CatalogBarcodeInput from '../src/features/catalog/CatalogBarcodeInput';
import {shouldFocusCatalogBarcode} from '../src/features/catalog/catalogScannerFocusModel';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';

const terminal = {id: 'verified-terminal'};

test.each(['light', 'dark'] as const)(
  'barcode keyboard-wedge input preserves accessibility, Enter and 56dp (%s)',
  scheme => {
    const onChangeText = jest.fn();
    const onSubmit = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <CatalogBarcodeInput
          palette={getPosPalette(scheme)}
          value="8690000000012"
          onChangeText={onChangeText}
          onSubmit={onSubmit}
        />,
      );
    });

    // testID exists on exactly one native TextInput, not the forwardRef wrapper.
    const input = renderer.root.findByProps({testID: 'catalog-barcode-input'});
    expect(input.props.value).toBe('8690000000012');
    expect(input.props.accessibilityLabel).toBe('Ürün barkodu');
    expect(input.props.placeholder)
      .toBe('Barkod gir veya klavye tarayıcısıyla okut');
    expect(input.props.placeholderTextColor)
      .toBe(getPosPalette(scheme).muted);
    expect(input.props.style.minHeight).toBe(layoutTokens.minTouchTarget);
    expect(layoutTokens.minTouchTarget).toBeGreaterThanOrEqual(56);
    expect(input.props.submitBehavior).toBe('submit');
    expect(input.props.returnKeyType).toBe('done');
    expect(input.props.maxLength).toBe(64);
    expect(input.props.autoCapitalize).toBe('none');
    expect(input.props.autoCorrect).toBe(false);

    act(() => input.props.onChangeText('0869000000002'));
    act(() => input.props.onSubmitEditing());
    expect(onChangeText).toHaveBeenCalledTimes(1);
    expect(onChangeText).toHaveBeenCalledWith('0869000000002');
    expect(onSubmit).toHaveBeenCalledTimes(1);
    act(() => renderer.unmount());
  },
);

test.each([
  ['default rapid scan off', false, true, true, 'verified-terminal', false],
  ['no valid session', true, false, true, 'verified-terminal', false],
  ['unverified store', true, true, false, 'verified-terminal', false],
  ['no terminal selected', true, true, true, '', false],
  ['foreign terminal selected', true, true, true, 'foreign-terminal', false],
  ['fully authorized rapid scanner', true, true, true, 'verified-terminal', true],
] as const)(
  'focus gate: %s never grants extra terminal authority',
  (_name, quickScan, validScope, storeVerified, terminalId, allowed) => {
    expect(shouldFocusCatalogBarcode({
      quickScan, validScope, storeVerified, terminalId,
      eligibleTerminals: [terminal],
    })).toBe(allowed);
  },
);

test('focus gate requires an actually returned eligible terminal', () => {
  expect(shouldFocusCatalogBarcode({
    quickScan: true, validScope: true, storeVerified: true,
    terminalId: 'verified-terminal', eligibleTerminals: [],
  })).toBe(false);
});
