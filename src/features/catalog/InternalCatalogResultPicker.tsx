import React, {useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import type {InternalProductListItem} from '../../infrastructure/http/PosApiClient';

type Props = Readonly<{
  palette: PosPalette;
  products: readonly InternalProductListItem[];
}>;

/** Local identity-only suggestions: no network, basket, stock or price authority. */
export default function InternalCatalogResultPicker({palette, products}: Props) {
  const [filter, setFilter] = useState('');
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const generation = useRef(0);
  const renderedGeneration = generation.current;
  const lower = (value: string) => value.toLocaleLowerCase('tr-TR');
  const needle = lower(filter.trim());
  const visible = needle.length === 0 ? products :
    products.filter(product => [product.description, product.sku,
      ...product.barcodes].some(value => lower(value).includes(needle)));
  const currentFocused = visible.find(p => p.id === focusedId) ?? null;
  const selected = visible.find(p => p.id === selectedId) ?? null;

  function edit(value: string) {
    // Input is local to already verified page rows, never sent over HTTP.
    if (value.length > 64 || /[\u0000-\u001f\u007f]/.test(value)) return;
    generation.current++;
    setFilter(value);
    setFocusedId(null);
    setSelectedId(null);
  }

  function move(delta: 1 | -1) {
    if (generation.current !== renderedGeneration || visible.length === 0) return;
    const index = currentFocused === null ? (delta === 1 ? -1 : 0) :
      visible.findIndex(p => p.id === currentFocused.id);
    const next = (index + delta + visible.length) % visible.length;
    setFocusedId(visible[next].id);
    setSelectedId(null);
  }

  function choose(id: string) {
    // A stale press/Enter callback cannot select after local filter changed.
    if (generation.current !== renderedGeneration ||
        !visible.some(p => p.id === id)) return;
    setFocusedId(id);
    setSelectedId(id);
  }

  function key(keyName: string) {
    if (keyName === 'ArrowDown' || keyName === 'Down') move(1);
    else if (keyName === 'ArrowUp' || keyName === 'Up') move(-1);
    else if (keyName === 'Enter' || keyName === 'Return') {
      if (currentFocused) choose(currentFocused.id);
    } else if (keyName === 'Escape' || keyName === 'Esc') {
      if (generation.current !== renderedGeneration) return;
      setFocusedId(null);
      setSelectedId(null);
    }
  }

  const s = StyleSheet.create({
    input: {backgroundColor: palette.surfaceAlt, borderColor: palette.border,
      borderWidth: 1, borderRadius: 10, minHeight: layoutTokens.minTouchTarget,
      paddingHorizontal: space.md, color: palette.ink, fontSize: 16,
      marginTop: space.md},
    hint: {color: palette.muted, fontSize: 14, lineHeight: 21, marginTop: space.sm},
    row: {borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      padding: space.md, marginTop: space.sm,
      minHeight: layoutTokens.minTouchTarget, justifyContent: 'center'},
    focused: {borderColor: palette.accent, backgroundColor: palette.surfaceAlt},
    name: {color: palette.ink, fontSize: 16, fontWeight: '700'},
    selection: {borderColor: palette.border, borderWidth: 1,
      borderRadius: 10, padding: space.md, marginTop: space.md},
  });
  return (
    <View testID="internal-terminal-local-picker">
      <Text style={s.hint}>
        Gösterilen sonuçlar içinde filtrele. Bu alan yeniden sunucu sorgusu yapmaz.
      </Text>
      <TextInput testID="internal-terminal-local-filter"
        accessibilityLabel="Yüklenmiş ürün kimlikleri içinde ara"
        value={filter} onChangeText={edit} maxLength={64}
        autoCorrect={false} autoCapitalize="none"
        onKeyPress={event => key(event.nativeEvent.key)}
        onSubmitEditing={() => key('Enter')}
        placeholder="Sonuçlarda ara (ad, SKU, barkod)"
        placeholderTextColor={palette.muted}
        style={s.input}/>
      <Text style={s.hint}>
        Ok tuşlarıyla gezin, Enter ile yalnız kimliği önizle veya satıra dokun.
      </Text>
      {visible.length === 0 ? (
        <Text testID="internal-terminal-local-empty" style={s.hint}>
          Bu sayfalarda eşleşen kimlik yok. Yeni sunucu araması için üstteki alanı kullan.
        </Text>
      ) : null}
      {visible.map(product => {
        const isFocused = product.id === currentFocused?.id;
        const isSelected = product.id === selected?.id;
        return (
          <View key={product.id}
            testID={'internal-terminal-search-item-' + product.id}>
            <Pressable testID={'internal-terminal-local-select-' + product.id}
              accessibilityRole="button"
              accessibilityLabel={'Onaysız ürün kimliğini önizle: ' +
                product.description + ', ' + product.sku}
              accessibilityState={{selected: isSelected}}
              onPress={() => choose(product.id)}
              style={[s.row, (isFocused || isSelected) && s.focused]}>
              <Text style={s.name}>{product.description}</Text>
              <Text style={s.hint}>
                {product.sku + ' · ' + product.barcodes.join(', ')}
              </Text>
              <Text style={s.hint}>
                Fiyat ve stok doğrulanmadı. Satış başlatılamaz.
              </Text>
            </Pressable>
          </View>
        );
      })}
      {selected ? (
        <View testID="internal-terminal-local-selection" style={s.selection}>
          <Text style={s.name}>Yalnız kimlik önizlemesi: {selected.description}</Text>
          <Text style={s.hint}>SKU: {selected.sku}</Text>
          <Text style={s.hint}>Ürün ID: {selected.id}</Text>
          <Text style={s.hint}>
            Sepete eklenmedi. Onaylı fiyat, stok, vergi veya satış yetkisi yok.
          </Text>
        </View>
      ) : null}
    </View>
  );
}
