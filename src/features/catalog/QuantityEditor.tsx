import React, {useLayoutEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import PosActionButton from '../../design-system/components/PosActionButton';

type Props = Readonly<{
  palette: PosPalette;
  barcode: string;
  description: string;
  quantity: number;
  onQuantity(quantity: number): void;
}>;

const keys = ['7','8','9','4','5','6','1','2','3','00','0','BACKSPACE','CLEAR'] as const;
type Key = typeof keys[number];

/** Explicit 1..999 unit change. Neither money nor stock reservation. */
export default function QuantityEditor(props: Props) {
  // A different row or committed count retires the entire old input intent.
  return <QuantityEntry key={JSON.stringify([props.barcode,props.description,props.quantity])}
    {...props}/>;
}

function QuantityEntry({palette, barcode, description, quantity, onQuantity}: Props) {
  const [draft, setDraft] = useState(String(quantity));
  const [warning, setWarning] = useState('');
  const [padOpen, setPadOpen] = useState(false);
  const draftRef = useRef(draft);
  const rejectedInput = useRef(false);
  const beforePad = useRef({draft, rejected: false, warning: ''});
  const active = useRef(false);
  const epoch = useRef(0);
  const lastApplied = useRef<number|null>(null);
  useLayoutEffect(() => {
    active.current=true;
    return () => {active.current=false;};
  }, []);
  const renderEpoch = epoch.current;
  const current = () => active.current && renderEpoch===epoch.current;

  function write(value: string) {
    draftRef.current=value;
    rejectedInput.current=false;
    setDraft(value);
    setWarning('');
  }
  function change(value: string) {
    if (!current() || padOpen) return;
    if (/^\d{0,3}$/.test(value)) {
      write(value);
    } else {
      // A refused paste must not authorize the last accepted draft.
      rejectedInput.current=true;
      setWarning('Adet 1 ile 999 arasında olmalı.');
    }
  }
  function openPad() {
    if (!current() || padOpen) return;
    beforePad.current={draft:draftRef.current,rejected:rejectedInput.current,warning};
    epoch.current++;
    setPadOpen(true);
    write('');
  }
  function cancelPad() {
    if (!current() || !padOpen) return;
    epoch.current++;
    setPadOpen(false);
    const previous=beforePad.current;
    write(previous.draft);
    rejectedInput.current=previous.rejected;
    setWarning(previous.warning);
  }
  function pressKey(key: Key) {
    if (!current() || !padOpen) return;
    const value=draftRef.current;
    if (key==='CLEAR') {write('');return;}
    if (key==='BACKSPACE') {write(value.slice(0,-1));return;}
    const next=value+key;
    if (/^\d{1,3}$/.test(next)) write(next);
  }
  function apply() {
    if (!current()) return;
    const value=draftRef.current;
    const next=Number(value);
    if (rejectedInput.current || !/^\d{1,3}$/.test(value) || !Number.isSafeInteger(next) ||
        next < 1 || next > 999) {
      setWarning('Adet 1 ile 999 arasında olmalı.');
      return;
    }
    if (padOpen) {
      epoch.current++;
      setPadOpen(false);
    }
    write(String(next));
    if (next !== quantity && next !== lastApplied.current) {
      lastApplied.current=next;
      onQuantity(next);
    }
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
    pad: {marginTop:space.sm,gap:space.sm},
    grid: {flexDirection:'row',flexWrap:'wrap',gap:space.sm},
    cell: {flexBasis:'30%',flexGrow:1,minWidth:0},
    display: {color:palette.ink,fontSize:18,fontWeight:'700'},
  });

  return (
    <View testID={'basket-qty-editor-' + barcode}>
      <View style={s.row}>
        <Text style={s.label}>Adet yaz</Text>
        <TextInput
          testID={'basket-qty-input-' + barcode}
          accessibilityLabel={description + ' adet gir'}
          value={draft}
          editable={!padOpen}
          onChangeText={change}
          onSubmitEditing={() => {if (!padOpen) apply();}}
          keyboardType="number-pad"
          // Let one overflow character reach change(): a native cap of 3
          // silently truncates a paste such as 1000 to the valid count 100.
          // change()/apply() still accept at most 3 digits and never >999.
          maxLength={4}
          selectTextOnFocus={true}
          style={s.input}
        />
        {!padOpen ? <Pressable
          testID={'basket-qty-apply-' + barcode}
          accessibilityRole="button"
          accessibilityLabel={description + ' adedini uygula'}
          onPress={() => {if (!padOpen) apply();}}
          style={s.button}>
          <Text style={s.buttonText}>Uygula</Text>
        </Pressable> : null}
        {!padOpen ? <PosActionButton palette={palette}
          testID={'basket-qty-keypad-open-'+barcode} label="Tuş takımı"
          accessibilityLabel={description+' adet tuş takımını aç'} onPress={openPad}/> : null}
      </View>
      {padOpen ? <View style={s.pad} testID={'basket-qty-keypad-'+barcode}>
        <Text style={s.display} accessibilityLiveRegion="polite"
          accessibilityLabel={description+' girilen adet '+(draft||'boş')}>
          {draft||'—'}
        </Text>
        <View style={s.grid}>
          {keys.map(key=>{
            const label=key==='CLEAR'?'Temizle':key==='BACKSPACE'?'Sil':key;
            return <View key={key} style={s.cell}>
              <PosActionButton palette={palette} testID={'basket-qty-key-'+barcode+'-'+key}
                label={label} accessibilityLabel={description+' adet '+label}
                onPress={()=>pressKey(key)}/>
            </View>;
          })}
        </View>
        <PosActionButton palette={palette} testID={'basket-qty-keypad-confirm-'+barcode}
          label="Adedi uygula" accessibilityLabel={description+' girilen adedi onayla'}
          variant="primary" onPress={apply}/>
        <PosActionButton palette={palette} testID={'basket-qty-keypad-cancel-'+barcode}
          label="Vazgeç" accessibilityLabel={description+' adet girişinden vazgeç'}
          onPress={cancelPad}/>
      </View>:null}
      {!!warning && (
        <Text testID={'basket-qty-warning-' + barcode}
          accessibilityRole="alert"
          accessibilityLabel={description + ': ' + warning}
          accessibilityLiveRegion="polite" style={s.warning}>{warning}</Text>
      )}
    </View>
  );
}
