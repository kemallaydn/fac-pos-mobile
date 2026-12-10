import React, {useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import type {InternalProductListItem} from '../../infrastructure/http/PosApiClient';

type Props = Readonly<{
  palette: PosPalette;
  products: readonly InternalProductListItem[];
  serverQuery?: string;
}>;
type Choice = Readonly<{id: string; epoch: number}>;
const ALIAS_PREVIEW_STEP = 20;

function primaryBarcode(barcodes: readonly string[], filter: string,
  serverQuery: string): string {
  const exact = filter.trim();
  const needle = exact.toLocaleLowerCase('tr-TR');
  return (needle ? barcodes.find(code => code === exact) ??
    barcodes.find(code => code.toLocaleLowerCase('tr-TR') === needle) ??
    barcodes.find(code => code.toLocaleLowerCase('tr-TR').includes(needle)) : undefined) ??
    barcodes.find(code => code === serverQuery) ?? barcodes[0] ?? '';
}

/** Explicitly selected identity only; exact strings, never parsed as numbers. */
function BarcodeAliasPreview({barcodes, first, palette}: Readonly<{
  barcodes: readonly string[]; first: string; palette: PosPalette;
}>) {
  const [limit, setLimit] = useState(ALIAS_PREVIEW_STEP);
  const ordered = first && barcodes.includes(first)
    ? [first, ...barcodes.filter(code => code !== first)] : barcodes;
  const shown = Math.min(limit, ordered.length);
  const s = StyleSheet.create({
    label: {color: palette.muted, marginTop: space.sm, fontSize: 14, lineHeight: 21},
    code: {color: palette.ink, fontSize: 16, lineHeight: 24, marginTop: space.sm},
    more: {borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      minHeight: layoutTokens.minTouchTarget, justifyContent: 'center',
      padding: space.md, marginTop: space.sm},
  });
  return <View testID="internal-terminal-alias-preview">
    <Text testID="internal-terminal-alias-count" style={s.label}>
      {'Barkodlar: ' + shown + ' / ' + ordered.length}
    </Text>
    {ordered.slice(0, shown).map(code => (
      <Text key={code} selectable testID={'internal-terminal-alias-' + code}
        accessibilityLabel={'Barkod ' + code} style={s.code}>{code}</Text>
    ))}
    {shown < ordered.length ? <Pressable testID="internal-terminal-alias-more"
      accessibilityRole="button" accessibilityLabel="Daha fazla barkod göster"
      onPress={() => setLimit(previous => Math.max(previous,
        Math.min(shown + ALIAS_PREVIEW_STEP, ordered.length)))}
      style={s.more}>
      <Text style={s.code}>Daha fazla barkod göster</Text>
    </Pressable> : null}
  </View>;
}

/** Local identity-only suggestions: no network, basket, stock or price authority. */
export default function InternalCatalogResultPicker({palette, products, serverQuery = ''}: Props) {
  const [localFilter, setLocalFilter] = useState({value: ''});
  const filter = localFilter.value;
  const currentFilter = useRef('');
  const [focused, setFocused] = useState<Choice | null>(null);
  const [selection, setSelection] = useState<Choice | null>(null);
  const generation = useRef(0);
  const resultSetGeneration = useRef(0);
  const priorProducts = useRef(products);
  const priorQuery = useRef(serverQuery);
  // Fresh verified rows revoke even a same-ID old selection. Monotonic epochs
  // also prevent A->B->A result sets from resurrecting stale native callbacks.
  if (priorProducts.current !== products || priorQuery.current !== serverQuery) {
    priorProducts.current = products;
    priorQuery.current = serverQuery;
    generation.current++;
    resultSetGeneration.current++;
  }
  const renderedGeneration = generation.current;
  const renderedResultSetGeneration = resultSetGeneration.current;
  const lower = (value: string) => value.toLocaleLowerCase('tr-TR');
  const needle = lower(filter.trim());
  const visible = needle.length === 0 ? products :
    products.filter(product => [product.description, product.sku,
      ...product.barcodes].some(value => lower(value).includes(needle)));
  const currentFocused = focused?.epoch === renderedGeneration
    ? visible.find(p => p.id === focused.id) ?? null : null;
  const selected = selection?.epoch === renderedGeneration
    ? visible.find(p => p.id === selection.id) ?? null : null;

  function edit(value: string) {
    // Input is local to already verified page rows, never sent over HTTP.
    if (resultSetGeneration.current !== renderedResultSetGeneration ||
        value.length > 64 || /[\u0000-\u001f\u007f]/.test(value) ||
        value === currentFilter.current) return;
    // Admit successive native edits on the same result set, even before React
    // renders. A duplicate value must not retire the current rendered actions.
    currentFilter.current = value;
    generation.current++;
    // A fresh state object forces the new action epoch to render even when
    // multiple edits batch back to the original string (A -> B -> A).
    setLocalFilter({value});
    setFocused(null);
    setSelection(null);
  }

  function move(delta: 1 | -1) {
    if (generation.current !== renderedGeneration || visible.length === 0) return;
    const index = currentFocused === null ? (delta === 1 ? -1 : 0) :
      visible.findIndex(p => p.id === currentFocused.id);
    const next = (index + delta + visible.length) % visible.length;
    setFocused({id: visible[next].id, epoch: renderedGeneration});
    setSelection(null);
  }

  function choose(id: string) {
    // A stale press/Enter callback cannot select after local filter changed.
    if (generation.current !== renderedGeneration ||
        !visible.some(p => p.id === id)) return;
    setFocused({id, epoch: renderedGeneration});
    setSelection({id, epoch: renderedGeneration});
  }

  function key(keyName: string) {
    if (keyName === 'ArrowDown' || keyName === 'Down') move(1);
    else if (keyName === 'ArrowUp' || keyName === 'Up') move(-1);
    else if (keyName === 'Enter' || keyName === 'Return') {
      if (currentFocused) choose(currentFocused.id);
    } else if (keyName === 'Escape' || keyName === 'Esc') {
      if (generation.current !== renderedGeneration) return;
      setFocused(null);
      setSelection(null);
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
        const representative = primaryBarcode(product.barcodes, filter, serverQuery);
        return (
          <View key={product.id}
            testID={'internal-terminal-search-item-' + product.id}>
            <Pressable testID={'internal-terminal-local-select-' + product.id}
              accessibilityRole="button"
              accessibilityLabel={'Onaysız ürün kimliğini önizle: ' +
                product.description + ', ' + product.sku + ', ' + representative}
              accessibilityState={{selected: isSelected}}
              onPress={() => choose(product.id)}
              style={[s.row, (isFocused || isSelected) && s.focused]}>
              <Text style={s.name}>{product.description}</Text>
              <Text style={s.hint}>
                {product.sku + ' · ' + representative +
                  (product.barcodes.length > 1 ? ' · ' + product.barcodes.length + ' barkod' : '')}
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
          <BarcodeAliasPreview key={selected.id + ':' + renderedGeneration}
            barcodes={selected.barcodes} first={primaryBarcode(selected.barcodes, filter, serverQuery)}
            palette={palette}/>
          <Text style={s.hint}>
            Sepete eklenmedi. Onaylı fiyat, stok, vergi veya satış yetkisi yok.
          </Text>
        </View>
      ) : null}
    </View>
  );
}
