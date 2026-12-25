import React,{useState} from 'react';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import {layoutTokens,space,type PosPalette} from '../../design-system/posTheme';
import PosActionButton from '../../design-system/components/PosActionButton';
import {parseDemoMinor,formatDemoMinor} from './retailDemoModel';

type DemoCashKind='ADVANCE'|'WITHDRAWAL';
const SAMPLE_REASON=['Örnek kasa düzenleme','Örnek operasyon'] as const;
export function previewDemoCashOperation(kind:DemoCashKind,raw:string,reason:string,sampleLimit:number){
 const amount=parseDemoMinor(raw);
 if(!Number.isSafeInteger(sampleLimit)||sampleLimit<1||sampleLimit>999999999||amount===null||amount<1||amount>sampleLimit||
  !(SAMPLE_REASON as readonly string[]).includes(reason))return null;
 return {kind,amount,reason,movementOccurred:false} as const;
}
type Route='MENU'|'BILL'|'OTHER'|DemoCashKind;
/** Developer-only rehearsal. No network, real funds, web handoff, custody move or storage. */
export default function DemoCollectionsPanel({palette,locked}:Readonly<{palette:PosPalette;locked:boolean}>){
 const [open,setOpen]=useState(false);
 const [route,setRoute]=useState<Route>('MENU');
 const [amount,setAmount]=useState('');
 const [reason,setReason]=useState('');
 const [review,setReview]=useState(false);
 const [status,setStatus]=useState<'STATUS_ONLY'|'UNKNOWN'|null>(null);
 const sampleLimit=100000;
 const preview=route==='ADVANCE'||route==='WITHDRAWAL'?previewDemoCashOperation(route,amount,reason,sampleLimit):null;
 const s=StyleSheet.create({root:{gap:space.sm,padding:space.md,borderWidth:1,borderColor:palette.border,borderRadius:8},
  title:{fontSize:17,fontWeight:'800',color:palette.ink},text:{color:palette.ink},warning:{color:palette.caution,fontWeight:'700'},
  input:{minHeight:layoutTokens.minTouchTarget,borderWidth:1,borderColor:palette.border,color:palette.ink,padding:space.sm,borderRadius:8}});
 const action=(id:string,label:string,onPress:()=>void,disabled=false)=>disabled
  ?<PosActionButton key={id} palette={palette} testID={'demo-collect-'+id} label={label} accessibilityLabel={label} disabled/>
  :<PosActionButton key={id} palette={palette} testID={'demo-collect-'+id} label={label} accessibilityLabel={label} onPress={onPress}/>;
 const navigate=(next:Route)=>{setRoute(next);setAmount('');setReason('');setReview(false);setStatus(null);};
 if(!__DEV__)return null;
 if(!open||locked)return action('open','Örnek tahsilat ve kasa işlemleri',()=>setOpen(true),locked);
 return <View testID="demo-collect-panel" style={s.root}>
  <Text style={s.title}>Örnek tahsilat/kasa işlemleri</Text>
  <Text style={s.warning}>Gerçek tahsilat, para çekme, avans, hesap veya web sağlayıcı bağlantısı yok.</Text>
  {route==='MENU'?<View>
    {action('bill','Web fatura tahsilatı örneği',()=>navigate('BILL'))}
    {action('other','Diğer örnek işlemler',()=>navigate('OTHER'))}
    {action('advance','Örnek avans',()=>navigate('ADVANCE'))}
    {action('withdraw','Örnek para çekme',()=>navigate('WITHDRAWAL'))}
  </View>:null}
  {route==='BILL'?<View testID="demo-collect-bill-panel">
    <Text style={s.text}>Örnek fatura durumu · Sağlayıcı web adresi doğrulanmadı.</Text>
    {action('provider','Gerçek web bağlantısı kapalı',()=>{},true)}
    {action('refresh','Örnek durum bilgisini göster',()=>setStatus('STATUS_ONLY'))}
    {action('timeout','Belirsiz durum örneği',()=>setStatus('UNKNOWN'))}
    {status?<Text style={s.warning} testID="demo-collect-status">{status==='UNKNOWN'?'Örnek UNKNOWN · Yeni işlem veya iptal gönderilmez':'Örnek durum okundu · Gerçek sağlayıcı sonucu değil'}</Text>:null}
    {action('bill-cancel','Örnek ekranı iptal et',()=>navigate('MENU'))}
  </View>:null}
  {route==='OTHER'?<View>
    <Text style={s.text}>Diğer örnek işlem türleri</Text>
    {action('unsupported','Gerçek tahsilat türleri doğrulanmadı',()=>{},true)}
    {action('other-advance','Örnek avans formu',()=>navigate('ADVANCE'))}
    {action('other-withdraw','Örnek para çekme formu',()=>navigate('WITHDRAWAL'))}
  </View>:null}
  {route==='ADVANCE'||route==='WITHDRAWAL'?<View testID="demo-collect-cash-form">
    <Text style={s.title}>{route==='ADVANCE'?'Örnek avans':'Örnek para çekme'}</Text>
    <Text style={s.text}>Yalnız örnek tutar sınırı: {formatDemoMinor(sampleLimit)}</Text>
    <TextInput style={s.input} testID="demo-collect-amount" accessibilityLabel="Örnek tutar TL" value={amount}
      onChangeText={next=>{setAmount(next);setReview(false);}} keyboardType="decimal-pad" maxLength={11}/>
    <Text style={s.text}>Örnek neden: {reason||'Seçilmedi'}</Text>
    {SAMPLE_REASON.map((v,i)=>action('reason-'+i,v,()=>{setReason(v);setReview(false);}))}
    {preview===null?<Text style={s.warning}>Pozitif, örnek sınır içinde tutar ve neden gerekli.</Text>:null}
    {action('review','Örnek tutarı incele',()=>setReview(true),preview===null)}
    {review&&preview?<Text testID="demo-collect-review-result" style={s.warning}>Örnek tutar {formatDemoMinor(preview.amount)} · Para hareketi oluşturulmadı.</Text>:null}
  </View>:null}
  {route!=='MENU'?action('back','Örnek menüye dön',()=>navigate('MENU')):null}
  {action('close','Örnek işlemleri kapat ve sil',()=>{navigate('MENU');setOpen(false);})}
 </View>;
}
