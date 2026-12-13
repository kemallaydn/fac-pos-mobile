import React, {useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {isValidCatalogSearchText, type InternalProductListItem} from '../../infrastructure/http/PosApiClient';

type Props = Readonly<{
  palette: PosPalette;
  products: readonly InternalProductListItem[];
  serverQuery?: string;
  onPickBarcode?(productId: string, barcode: string): void;
}>;
type Choice = Readonly<{id: string; epoch: number}>;
const ALIAS_PREVIEW_STEP = 20;

function primaryBarcode(barcodes: readonly string[], filter: string,
  serverQuery: string): string {
  const exact = filter.trim();
  const needle = exact.toLowerCase();
  return (needle ? barcodes.find(code => code === exact) ??
    barcodes.find(code => code.toLowerCase() === needle) ??
    barcodes.find(code => code.toLowerCase().includes(needle)) : undefined) ??
    barcodes.find(code => code === serverQuery) ?? barcodes[0] ?? '';
}

/** Explicitly selected identity only; exact strings, never parsed as numbers. */
function BarcodeAliasPreview({barcodes, first, palette, onPick}: Readonly<{
  barcodes: readonly string[]; first: string; palette: PosPalette;
  onPick?(code: string): void;
}>) {
  const [limit, setLimit] = useState(ALIAS_PREVIEW_STEP);
  const ordered = first && barcodes.includes(first)
    ? [first, ...barcodes.filter(code => code !== first)] : barcodes;
  const shown = Math.min(limit, ordered.length);
  const s = StyleSheet.create({
    label: {color: palette.muted, marginTop: space.sm, fontSize: 14, lineHeight: 21},
    code: {color: palette.ink, fontSize: 16, lineHeight: 24, marginTop: space.sm},
    row: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between',
      alignItems: 'center', columnGap: space.sm},
    pick: {minHeight: layoutTokens.minTouchTarget, justifyContent: 'center',
      paddingHorizontal: space.md, backgroundColor: palette.surfaceAlt,
      marginTop: space.sm, borderRadius: 10},
    pickLabel: {fontSize: 15, fontWeight: '700', color: palette.ink},
    more: {borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      minHeight: layoutTokens.minTouchTarget, justifyContent: 'center',
      padding: space.md, marginTop: space.sm},
  });
  return <View testID="internal-terminal-alias-preview">
    <Text testID="internal-terminal-alias-count" style={s.label}>
      {'Barkodlar: ' + shown + ' / ' + ordered.length}
    </Text>
    {ordered.slice(0, shown).map(code => (
      <View key={code} style={s.row}>
        <Text selectable testID={'internal-terminal-alias-' + code}
          accessibilityLabel={'Barkod ' + code} style={s.code}>{code}</Text>
        {onPick ? (
          <Pressable testID={'internal-terminal-use-alias-' + code}
            accessibilityRole="button" accessibilityLabel={code + ' barkodunu tam aramaya aktar'}
            accessibilityHint="Barkod alanını doldurur. Sorguyu sen başlatırsın."
            onPress={() => onPick(code)} style={s.pick}>
            <Text style={s.pickLabel}>Tam aramaya aktar</Text>
          </Pressable>
        ) : null}
      </View>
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
export default function InternalCatalogResultPicker({
  palette, products, serverQuery = '', onPickBarcode,
}: Props) {
  const [localFilter, setLocalFilter] = useState({value: ''});
  const filter = localFilter.value;
  const currentFilter = useRef('');
  const [focused, setFocused] = useState<Choice | null>(null);
  const liveFocus = useRef<Choice | null>(null);
  const [selection, setSelection] = useState<Choice | null>(null);
  const liveChoice = useRef<Choice | null>(null);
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
    liveFocus.current = null;
    liveChoice.current = null;
  }
  const renderedGeneration = generation.current;
  const renderedResultSetGeneration = resultSetGeneration.current;
  const needle = filter.trim();
  const nameNeedle = needle.toLocaleLowerCase('tr-TR');
  const identifierNeedle = needle.toLowerCase();
  const visible = needle.length === 0 ? products :
    products.filter(product =>
      product.description.toLocaleLowerCase('tr-TR').includes(nameNeedle) ||
      product.sku.toLowerCase().includes(identifierNeedle) ||
      product.barcodes.some(code => code.toLowerCase().includes(identifierNeedle)));
  const currentFocused = focused?.epoch === renderedGeneration
    ? visible.find(p => p.id === focused.id) ?? null : null;
  const selected = selection?.epoch === renderedGeneration
    ? visible.find(p => p.id === selection.id) ?? null : null;

  function edit(value: string) {
    // Input is local to already verified page rows, never sent over HTTP.
    if (resultSetGeneration.current !== renderedResultSetGeneration ||
        !isValidCatalogSearchText(value) ||
        value === currentFilter.current) return;
    // Admit successive native edits on the same result set, even before React
    // renders. A duplicate value must not retire the current rendered actions.
    currentFilter.current = value;
    generation.current++;
    // A fresh state object forces the new action epoch to render even when
    // multiple edits batch back to the original string (A -> B -> A).
    setLocalFilter({value});
    liveFocus.current = null;
    setFocused(null);
    liveChoice.current = null;
    setSelection(null);
  }

  function clearFilter() {
    if (!filter || generation.current !== renderedGeneration ||
        resultSetGeneration.current !== renderedResultSetGeneration) return;
    edit('');
  }

  function move(delta: 1 | -1) {
    if (generation.current !== renderedGeneration || visible.length === 0) return;
    // Keyboard events can be batched before React renders the new focus.
    // Advance the live, generation-owned cursor instead of captured render state.
    const cursor = liveFocus.current;
    const index = cursor?.epoch === renderedGeneration
      ? visible.findIndex(p => p.id === cursor.id) : -1;
    const start = index < 0 ? (delta === 1 ? -1 : 0) : index;
    const next = (start + delta + visible.length) % visible.length;
    const choice = {id: visible[next].id, epoch: renderedGeneration};
    liveFocus.current = choice;
    setFocused(choice);
    liveChoice.current = null;
    setSelection(null);
  }

  function choose(id: string) {
    // A stale press/Enter callback cannot select after local filter changed.
    if (generation.current !== renderedGeneration ||
        !visible.some(p => p.id === id)) return;
    const choice = {id, epoch: renderedGeneration};
    liveChoice.current = choice;
    liveFocus.current = choice;
    setFocused(choice);
    setSelection(choice);
  }

  function previewFocused() {
    // A retained preview press must not confirm a different, newly focused row.
    if (generation.current !== renderedGeneration || !focused ||
        !currentFocused || liveFocus.current !== focused) return;
    choose(currentFocused.id);
  }

  function key(keyName: string) {
    if (keyName === 'ArrowDown' || keyName === 'Down') move(1);
    else if (keyName === 'ArrowUp' || keyName === 'Up') move(-1);
    else if (keyName === 'Enter' || keyName === 'Return') {
      const cursor = liveFocus.current;
      if (cursor?.epoch === renderedGeneration) choose(cursor.id);
    } else if (keyName === 'Escape' || keyName === 'Esc') {
      if (generation.current !== renderedGeneration) return;
      liveFocus.current = null;
      setFocused(null);
      liveChoice.current = null;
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
    clear: {borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      minHeight: layoutTokens.minTouchTarget, justifyContent: 'center',
      paddingHorizontal: space.md, marginTop: space.sm},
    disabled: {opacity: 0.45},
    navigation: {flexDirection: 'row', flexWrap: 'wrap', gap: space.sm,
      marginTop: space.sm},
    navigationButton: {flexGrow: 1, minHeight: layoutTokens.minTouchTarget,
      borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      justifyContent: 'center', alignItems: 'center', paddingHorizontal: space.md},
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
      <Pressable testID="internal-terminal-local-clear" accessibilityRole="button"
        accessibilityLabel="Yüklenmiş sonuç filtresini temizle"
        disabled={!filter} accessibilityState={{disabled: !filter}}
        onPress={clearFilter} style={[s.clear, !filter && s.disabled]}>
        <Text style={s.name}>Sonuç filtresini temizle</Text>
      </Pressable>
      <Text style={s.hint}>
        Ok tuşlarıyla veya gezinme düğmeleriyle ürün seç. Enter, önizleme düğmesi veya satıra dokunma yalnız kimliği önizler.
      </Text>
      {visible.length > 0 ? (
        <>
          <Text testID="internal-terminal-local-focus-position"
            accessibilityLiveRegion="polite" style={s.hint}>
            {currentFocused ? (visible.findIndex(p => p.id === currentFocused.id) + 1) +
              ' / ' + visible.length + ' · ' + currentFocused.description : 'Gezinilecek ürün seçilmedi.'}
          </Text>
          <View style={s.navigation}>
            <Pressable testID="internal-terminal-local-previous" accessibilityRole="button"
              accessibilityLabel="Önceki ürüne git" onPress={() => move(-1)}
              style={s.navigationButton}>
              <Text style={s.name}>Önceki</Text>
            </Pressable>
            <Pressable testID="internal-terminal-local-next" accessibilityRole="button"
              accessibilityLabel="Sonraki ürüne git" onPress={() => move(1)}
              style={s.navigationButton}>
              <Text style={s.name}>Sonraki</Text>
            </Pressable>
            <Pressable testID="internal-terminal-local-preview-focused" accessibilityRole="button"
              accessibilityLabel="Odaklanan ürün kimliğini önizle"
              disabled={!currentFocused} accessibilityState={{disabled: !currentFocused}}
              onPress={previewFocused} style={[s.navigationButton, !currentFocused && s.disabled]}>
              <Text style={s.name}>Önizle</Text>
            </Pressable>
          </View>
        </>
      ) : null}
      <Text testID="internal-terminal-local-count"
        accessibilityLiveRegion="polite" style={s.hint}>
        {visible.length + ' / ' + products.length + ' yüklenen ürün'}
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
            palette={palette}
            onPick={onPickBarcode ? code => {
              if (generation.current !== renderedGeneration || !selection ||
                  liveChoice.current !== selection || !selected.barcodes.includes(code)) return;
              onPickBarcode(selected.id, code);
            } : undefined}/>
          <Text style={s.hint}>
            Sepete eklenmedi. Onaylı fiyat, stok, vergi veya satış yetkisi yok.
          </Text>
        </View>
      ) : null}
    </View>
  );
}
