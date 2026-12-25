import React,{useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {space,type PosPalette} from '../../design-system/posTheme';
import PosActionButton from '../../design-system/components/PosActionButton';

type Channel='QR'|'SMS'|'EMAIL'|'PRINT';
type OutputType='RECEIPT'|'REPORT';
type Outcome='READY'|'FAILED'|'UNKNOWN';
const CHANNELS:Readonly<Record<OutputType,readonly Channel[]>>={RECEIPT:['QR','SMS','EMAIL','PRINT'],REPORT:['PRINT']};
const NAMES:Readonly<Record<Channel,string>>={QR:'QR',SMS:'SMS',EMAIL:'E-posta',PRINT:'Yazıcı'};
export function exampleOutputStatus(type:OutputType,channel:Channel|null,outcome:Outcome|null){
 if(!channel||!outcome||!CHANNELS[type].includes(channel))return null;
 return {type,channel,outcome,deliveryOccurred:false,mayRetry:false} as const;
}
/** No output API, QR data, contact fields, actual sharing or device calls. */
export default function DemoOutputPanel({palette}:Readonly<{palette:PosPalette}>){
 const [open,setOpen]=useState(false);
 const [type,setType]=useState<OutputType>('RECEIPT');
 const [channel,setChannel]=useState<Channel|null>(null);
 const [outcome,setOutcome]=useState<Outcome|null>(null);
 const status=exampleOutputStatus(type,channel,outcome);
 const s=StyleSheet.create({root:{gap:space.sm,padding:space.md,borderWidth:1,borderColor:palette.border,borderRadius:8},
  title:{color:palette.ink,fontSize:17,fontWeight:'800'},text:{color:palette.ink},warning:{color:palette.caution,fontWeight:'700'}});
 const action=(id:string,label:string,onPress:()=>void,disabled=false)=>disabled
  ?<PosActionButton key={id} palette={palette} testID={'demo-output-'+id} label={label} accessibilityLabel={label} disabled/>
  :<PosActionButton key={id} palette={palette} testID={'demo-output-'+id} label={label} accessibilityLabel={label} onPress={onPress}/>;
 const reset=()=>{setType('RECEIPT');setChannel(null);setOutcome(null);setOpen(false);};
 if(!__DEV__)return null;
 if(!open)return action('open','Örnek belge çıktı kanalları',()=>setOpen(true));
 return <View style={s.root} testID="demo-output-panel">
  <Text style={s.title}>Örnek çıktı kanalı incelemesi</Text>
  <Text style={s.warning}>Mali belge veya rapor düzenlenmez. QR, ileti veya yazıcı çıktısı oluşturulmaz.</Text>
  {action('receipt','Örnek fiş kanalları',()=>{setType('RECEIPT');setChannel(null);setOutcome(null);})}
  {action('report','Örnek rapor yazıcı kanalı',()=>{setType('REPORT');setChannel(null);setOutcome(null);})}
  <Text style={s.text}>{type==='RECEIPT'?'Örnek fiş':'Örnek rapor'} · Kanal: {channel?NAMES[channel]:'Seçilmedi'}</Text>
  {CHANNELS[type].map(c=>action('channel-'+c,'Örnek '+NAMES[c]+' seç',()=>{setChannel(c);setOutcome(null);}))}
  {action('ready','Hazır çıktı örneği',()=>setOutcome('READY'),!channel)}
  {action('failed','Çıktı hatası örneği',()=>setOutcome('FAILED'),!channel)}
  {action('unknown','Belirsiz çıktı örneği',()=>setOutcome('UNKNOWN'),!channel)}
  {status?<View testID="demo-output-result">
   <Text style={s.warning}>{status.outcome==='READY'?'Örnek hazır · Gönderilmedi veya basılmadı':status.outcome==='FAILED'?'Örnek çıktı hatası · Belge/satış sonucu değiştirilmedi':'Örnek belirsiz çıktı · Tekrar gönderim yok'}</Text>
   <Text style={s.text}>Gerçek çıktı veya paylaşım yapılmadı.</Text>
  </View>:null}
  {action('close','Örnek çıktı incelemesini kapat',reset)}
 </View>;
}
