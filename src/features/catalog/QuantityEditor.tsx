import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';

type Props = Readonly<{
  palette: PosPalette;
  barcode: string;
  description: string;
  quantity: number;
  onQuantity(quantity: number): void;
}>;

/** Explicit 1..999 unit change. Neither money nor stock reservation. */
export default function QuantityEditor({
  palette, barcode, description, quantity, onQuantity,
}: Props) {
  const [draft, setDraft] = useState(String(quantity));
  const [warning, setWarning] = useState('');
  // A reused editor must never show another barcode's unsaved quantity.
  useEffect(() => {
    setDraft(String(quantity));
    setWarning('');
  }, [quantity, barcode]);

  function change(value: string) {
    if (/^\d{0,3}$/.test(value)) {
      setDraft(value);
      setWarning('');
    }
  }

  function apply() {
    if (!/^\d{1,3}$/.test(draft) ||
        !Number.isSafeInteger(Number(draft)) ||
        Number(draft) < 1 || Number(draft) > 999) {
      setWarning('Adet 1 ile 999 arasında olmalı.');
      return;
    }
    const next = Number(draft);
    setDraft(String(next));
    setWarning('');
    if (next !== quantity) onQuantity(next);
  }

  const s = StyleSheet.create({
    row: {
      flexDirection: 'row', flexWrap: 'wrap', gap: space.sm,
      alignItems: 'center', marginTop: space.sm,
    },
    label: {color: palette.muted, fontSize: 13},
    input: {
      minHeight: layoutTokens.minTouchTarget, minWidth: 90,
      borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      color: palette.ink, backgroundColor: palette.canvas,
      fontSize: 16, paddingHorizontal: space.md,
    },
    button: {
      minHeight: layoutTokens.minTouchTarget, justifyContent: 'center',
      borderRadius: 10, backgroundColor: palette.surfaceAlt,
      borderColor: palette.border, borderWidth: 1,
      paddingHorizontal: space.md,
    },
    buttonText: {color: palette.ink, fontSize: 14, fontWeight: '700'},
    warning: {color: palette.caution, fontSize: 13},
  });

  return (
    <View testID={'basket-qty-editor-' + barcode}>
      <View style={s.row}>
        <Text style={s.label}>Adet yaz</Text>
        <TextInput
          testID={'basket-qty-input-' + barcode}
          accessibilityLabel={description + ' adet gir'}
          value={draft}
          onChangeText={change}
          onSubmitEditing={apply}
          keyboardType="number-pad"
          maxLength={3}
          selectTextOnFocus={true}
          style={s.input}
        />
        <Pressable
          testID={'basket-qty-apply-' + barcode}
          accessibilityRole="button"
          accessibilityLabel={description + ' adedini uygula'}
          onPress={apply}
          style={s.button}>
          <Text style={s.buttonText}>Uygula</Text>
        </Pressable>
      </View>
      {!!warning && (
        <Text testID={'basket-qty-warning-' + barcode}
          accessibilityRole="alert"
          accessibilityLabel={description + ': ' + warning}
          accessibilityLiveRegion="polite" style={s.warning}>{warning}</Text>
      )}
    </View>
  );
}
