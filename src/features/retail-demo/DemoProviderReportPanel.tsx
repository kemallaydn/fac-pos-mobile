import React,{useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import PosActionButton from '../../design-system/components/PosActionButton';
import {space,type PosPalette} from '../../design-system/posTheme';
import {formatDemoMinor} from './retailDemoModel';

type Kind='BANK_DEVICE'|'TRANSIT'|'CREDIT';
type Scenario='EMPTY'|'UNAVAILABLE'|'EXAMPLE';
const LABELS:Readonly<Record<Kind,string>>={BANK_DEVICE:'Banka/cihaz raporu örneği',TRANSIT:'Ulaşım kartı raporu örneği',CREDIT:'Veresiye/kredi raporu örneği'};
const DEMO_TOTALS:Readonly<Record<Kind,{count:number;minor:number}>>={BANK_DEVICE:{count:3,minor:4250},TRANSIT:{count:2,minor:2200},CREDIT:{count:1,minor:1000}};
export function exampleProviderReport(kind:Kind,scenario:Scenario){
 if(scenario==='UNAVAILABLE')return {kind,scenario,rows:null} as const;
 if(scenario==='EMPTY')return {kind,scenario,rows:{count:0,minor:0}} as const;
 return {kind,scenario,rows:DEMO_TOTALS[kind]} as const;
}
/** No actual provider report, bank settlement, fiscal X/Z or device request. */
export default function DemoProviderReportPanel({palette}:Readonly<{palette:PosPalette}>){
 const [open,setOpen]=useState(false);
 const [kind,setKind]=useState<Kind>('BANK_DEVICE');
 const [report,setReport]=useState<ReturnType<typeof exampleProviderReport>|null>(null);
 const s=StyleSheet.create({root:{gap:space.sm,padding:space.md,borderWidth:1,borderColor:palette.border,borderRadius:8},
  title:{color:palette.ink,fontSize:17,fontWeight:'800'},text:{color:palette.ink},warning:{color:palette.caution,fontWeight:'700'}});
 const action=(id:string,label:string,onPress:()=>void)=><PosActionButton key={id} testID={'demo-provider-report-'+id} palette={palette} label={label} accessibilityLabel={label} onPress={onPress}/>;
 if(!__DEV__)return null;
 if(!open)return action('open','Örnek sağlayıcı raporları',()=>setOpen(true));
 return <View style={s.root} testID="demo-provider-report-panel">
  <Text style={s.title}>Örnek sağlayıcı raporları</Text>
  <Text style={s.warning}>Yalnız sentetik örnek. Banka, cihaz, kart, kredi, mali kapanış veya gerçek mutabakat bilgisi değildir.</Text>
  {(['BANK_DEVICE','TRANSIT','CREDIT'] as const).map(k=>action(k,LABELS[k],()=>{setKind(k);setReport(null);}))}
  <Text style={s.text}>Seçilen örnek: {LABELS[kind]}</Text>
  {action('example','Örnek dolu rapor göster',()=>setReport(exampleProviderReport(kind,'EXAMPLE')))}
  {action('empty','Örnek boş rapor göster',()=>setReport(exampleProviderReport(kind,'EMPTY')))}
  {action('unknown','Doğrulanamayan rapor örneği',()=>setReport(exampleProviderReport(kind,'UNAVAILABLE')))}
  {report?<View testID="demo-provider-report-result">
    {report.rows?<Text style={s.text}>{report.scenario==='EMPTY'?'Örnek boş kayıt':'Örnek kayıt'} · {report.rows.count} · {formatDemoMinor(report.rows.minor)}</Text>:
      <Text style={s.warning}>Örnek sonuç doğrulanamadı. Gerçek toplam bilinmiyor; sıfır varsayılmadı.</Text>}
  </View>:null}
  {action('close','Örnek rapor ekranını kapat',()=>{setReport(null);setKind('BANK_DEVICE');setOpen(false);})}
 </View>;
}
