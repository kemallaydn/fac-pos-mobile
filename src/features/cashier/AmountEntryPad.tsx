import React,{useLayoutEffect,useRef,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import PosActionButton from '../../design-system/components/PosActionButton';
import {space,type PosPalette} from '../../design-system/posTheme';
import {applyAmountKey,formatEntryMinor,positiveEntryMinor,type AmountKey} from '../../domain/sales/amountEntry';
import {currencyUnit,type CurrencyUnit} from '../../domain/sales/exactMoney';

type Props=Readonly<{
  palette:PosPalette;
  entryId:string;
  currency:CurrencyUnit;
  initialMinor?:string;
  onAccept:(minor:string)=>void;
  onCancel:()=>void;
}>;

const keys:readonly AmountKey[]=['7','8','9','4','5','6','1','2','3','00','0','000','.','BACKSPACE','CLEAR'];

/** Reusable entry control only. Parent must supply verified scale and scope.
 * No product count conversion, payment approval or ledger mutation.
 */
export default function AmountEntryPad(props:Props) {
  const unit=currencyUnit(props.currency);
  return <Entry key={JSON.stringify([props.entryId,unit.code,unit.minorDigits,props.initialMinor??null])}
    {...props} currency={unit}/>;
}

function Entry({palette,currency,initialMinor,onAccept,onCancel}:Props) {
  const [draft,setDraft]=useState(()=>initialMinor===undefined?'':formatEntryMinor(currency,initialMinor));
  const draftRef=useRef(draft);
  const active=useRef(false);
  const finished=useRef(false);
  const callbacks=useRef({onAccept,onCancel});
  useLayoutEffect(()=>{callbacks.current={onAccept,onCancel};},[onAccept,onCancel]);
  useLayoutEffect(()=>{active.current=true;return ()=>{active.current=false;};},[]);
  const [closed,setClosed]=useState(false);
  function press(key:AmountKey) {
    if(!active.current||finished.current)return;
    const next=applyAmountKey(currency,draftRef.current,key);
    draftRef.current=next;setDraft(next);
  }
  function finish(cancel:boolean) {
    if(!active.current||finished.current)return;
    const minor=cancel?null:positiveEntryMinor(currency,draftRef.current);
    if(!cancel&&minor===null)return;
    finished.current=true;setClosed(true);
    if(cancel)callbacks.current.onCancel();
    else if(minor!==null)callbacks.current.onAccept(minor);
  }
  const minor=positiveEntryMinor(currency,draft);
  const s=StyleSheet.create({
    root:{gap:space.sm,minWidth:0},
    title:{fontSize:17,fontWeight:'800',color:palette.ink},
    amount:{fontSize:24,fontWeight:'700',color:palette.ink,padding:space.md,
      backgroundColor:palette.surfaceAlt,borderRadius:10},
    hint:{fontSize:13,color:palette.muted,lineHeight:20},
    grid:{flexDirection:'row',flexWrap:'wrap',gap:space.sm},
    cell:{flexBasis:'30%',flexGrow:1,minWidth:0},
  });
  return <View style={s.root} testID="amount-entry-pad">
    <Text style={s.title}>Tutar gir</Text>
    <Text style={s.amount} testID="amount-entry-value" accessibilityLiveRegion="polite"
      accessibilityLabel={'Girilen tutar '+(draft.replace('.',',')||'boş')+' '+currency.code}>
      {(draft.replace('.',',')||'—')+' '+currency.code}
    </Text>
    <Text style={s.hint}>Tutar girişi tek başına ödeme onayı değildir.</Text>
    <View style={s.grid}>
      {keys.map(key=>{
        const label=key==='.'?',':key==='BACKSPACE'?'Sil':key==='CLEAR'?'Temizle':key;
        const accessibilityLabel=key==='.'?'Ondalık ayırıcı':key==='BACKSPACE'?'Son haneyi sil':
          key==='CLEAR'?'Tutarı temizle':key;
        const id=key==='.'?'decimal':key;
        const base={palette,label,testID:'amount-key-'+id,accessibilityLabel};
        return <View key={key} style={s.cell}>
          {closed||(key==='.'&&(currency.minorDigits===0||draft.includes('.')))
            ?<PosActionButton {...base} disabled/>
            :<PosActionButton {...base} onPress={()=>press(key)}/>}
        </View>;
      })}
    </View>
    {closed||minor===null
      ?<PosActionButton palette={palette} label="Tutarı onayla" accessibilityLabel="Tutarı onayla" testID="amount-entry-accept" disabled/>
      :<PosActionButton palette={palette} label="Tutarı onayla" accessibilityLabel="Tutarı onayla" testID="amount-entry-accept"
        variant="primary" onPress={()=>finish(false)}/>}
    {closed
      ?<PosActionButton palette={palette} label="Vazgeç" accessibilityLabel="Tutar girişini iptal et" testID="amount-entry-cancel" disabled/>
      :<PosActionButton palette={palette} label="Vazgeç" accessibilityLabel="Tutar girişini iptal et" testID="amount-entry-cancel"
        onPress={()=>finish(true)}/>}
  </View>;
}
