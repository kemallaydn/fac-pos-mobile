import React,{useState} from 'react';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import {layoutTokens,space,type PosPalette} from '../../design-system/posTheme';
import PosActionButton from '../../design-system/components/PosActionButton';
import {formatDemoMinor,parseDemoMinor} from './retailDemoModel';

export const DEMO_REFUND_REASONS=['Örnek ürün değişimi','Örnek yanlış ürün'] as const;
type DemoReason=typeof DEMO_REFUND_REASONS[number];
export function previewDemoRefund(total:number,raw:string,reason:string){
  const amount=parseDemoMinor(raw);
  if(!Number.isSafeInteger(total)||total<=0||total>999999999||amount===null||amount<=0||amount>total||
    !(DEMO_REFUND_REASONS as readonly string[]).includes(reason))return null;
  return {amount,remaining:total-amount,kind:amount===total?'FULL':'PARTIAL',reason};
}
/** Entirely synthetic; cannot create or execute a refund. */
export default function DemoRefundPanel({palette,total}:Readonly<{palette:PosPalette;total:number}>){
  const [open,setOpen]=useState(false);
  const [raw,setRaw]=useState('');
  const [reason,setReason]=useState<DemoReason|''>('');
  const [review,setReview]=useState(false);
  const snapshot=previewDemoRefund(total,raw,reason);
  const s=StyleSheet.create({root:{gap:space.sm,padding:space.md,borderWidth:1,borderColor:palette.border,borderRadius:8},
    title:{fontSize:18,fontWeight:'800',color:palette.ink},text:{color:palette.ink,fontSize:15},warning:{color:palette.caution,fontWeight:'700'},
    input:{minHeight:layoutTokens.minTouchTarget,borderWidth:1,borderColor:palette.border,color:palette.ink,padding:space.md,borderRadius:8}});
  const action=(id:string,label:string,onPress:()=>void,disabled=false)=>disabled
    ?<PosActionButton key={id} testID={id} palette={palette} label={label} accessibilityLabel={label} disabled/>
    :<PosActionButton key={id} testID={id} palette={palette} label={label} accessibilityLabel={label} onPress={onPress}/>;
  const close=()=>{setRaw('');setReason('');setReview(false);setOpen(false);};
  if(!__DEV__)return null;
  if(!open)return action('demo-refund-open','Örnek iade incelemesini aç',()=>setOpen(true));
  return <View testID="demo-refund-panel" style={s.root}>
    <Text style={s.title}>Örnek iade incelemesi</Text>
    <Text style={s.warning}>İade yapılmaz. Bu tutar ve nedenler yalnızca deneme senaryosudur.</Text>
    <Text style={s.text}>Örnek alışveriş tutarı: {formatDemoMinor(total)}</Text>
    <TextInput testID="demo-refund-amount" accessibilityLabel="Örnek iade tutarı TL" style={s.input} value={raw}
      onChangeText={value=>{setRaw(value);setReview(false);}} keyboardType="decimal-pad" maxLength={11}/>
    {action('demo-refund-full','Örnek tutarın tamamını seç',()=>{setRaw(formatDemoMinor(total).replace(' TL',''));setReview(false);})}
    <Text style={s.text}>Örnek neden: {reason||'Seçilmedi'}</Text>
    {DEMO_REFUND_REASONS.map((value,index)=>action('demo-refund-reason-'+index,value,()=>{setReason(value);setReview(false);}))}
    {snapshot===null?<Text style={s.warning}>Pozitif, uygun örnek tutar ve neden seçilmeli.</Text>:null}
    {action('demo-refund-review','İade önizlemesini göster',()=>setReview(true),snapshot===null)}
    {review&&snapshot?<View testID="demo-refund-review-result">
      <Text style={s.warning}>MALİ DEĞERİ YOK · İade gönderilmedi</Text>
      <Text style={s.text}>{snapshot.kind==='FULL'?'Tam örnek iade':'Kısmi örnek iade'}: {formatDemoMinor(snapshot.amount)}</Text>
      <Text style={s.text}>Örnek kalan: {formatDemoMinor(snapshot.remaining)} · {snapshot.reason}</Text>
    </View>:null}
    {action('demo-refund-cancel','Önizlemeyi kapat ve sil',close)}
  </View>;
}
