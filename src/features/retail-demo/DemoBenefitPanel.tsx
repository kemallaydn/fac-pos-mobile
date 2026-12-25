import React,{useState} from 'react';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import {layoutTokens,space,type PosPalette} from '../../design-system/posTheme';
import PosActionButton from '../../design-system/components/PosActionButton';
import {demoBenefitAdapter,previewDemoBenefit,type DemoBenefitKind,type DemoBenefit} from './demoBenefitModel';
import {parseDemoInteger} from './retailDemoModel';

/** Alternate tender prototype has no effect on quote, tender or sale. */
export default function DemoBenefitPanel({palette,locked}:Readonly<{palette:PosPalette;locked:boolean}>){
 const [open,setOpen]=useState(false);
 const [kind,setKind]=useState<DemoBenefitKind>('GIFT');
 const [code,setCode]=useState('');
 const [result,setResult]=useState<DemoBenefit|null>(null);
 const [searched,setSearched]=useState(false);
 const [units,setUnits]=useState('');
 const [scenario,setScenario]=useState<'EXAMPLE_OK'|'EXAMPLE_DECLINED'|'EXAMPLE_UNKNOWN'|null>(null);
 const [review,setReview]=useState(false);
 const preview=previewDemoBenefit(result,parseDemoInteger(units,10000),scenario);
 const s=StyleSheet.create({root:{gap:space.sm,padding:space.md,borderWidth:1,borderColor:palette.border,borderRadius:8},
   title:{color:palette.ink,fontSize:17,fontWeight:'800'},text:{color:palette.ink},warning:{color:palette.caution,fontWeight:'700'},
   input:{minHeight:layoutTokens.minTouchTarget,borderWidth:1,borderColor:palette.border,color:palette.ink,padding:space.sm,borderRadius:8}});
 const action=(id:string,label:string,onPress:()=>void,disabled=false)=>disabled
   ?<PosActionButton key={id} testID={'demo-benefit-'+id} palette={palette} label={label} accessibilityLabel={label} disabled/>
   :<PosActionButton key={id} testID={'demo-benefit-'+id} palette={palette} label={label} accessibilityLabel={label} onPress={onPress}/>;
 const reset=()=>{setCode('');setResult(null);setSearched(false);setUnits('');setScenario(null);setReview(false);};
 if(!__DEV__)return null;
 if(!open||locked)return action('open','Örnek diğer ödeme yöntemleri',()=>setOpen(true),locked);
 return <View testID="demo-benefit-panel" style={s.root}>
  <Text style={s.title}>Örnek alternatif yöntemler</Text>
  <Text style={s.warning}>Gerçek sağlayıcı bağlı değil. PIN, OTP, kart veya müşteri bilgisi girmeyin. Örnek birimler paraya dönüşmez ve sepeti etkilemez.</Text>
  {([['GIFT','Hediye kartı örneği'],['POINTS','Puan örneği'],['CREDIT','Kredi/veresiye örneği']] as const).map(([k,label])=>action('kind-'+k,label,()=>{if(k!==kind){reset();setKind(k);}}))}
  <Text style={s.text}>Örnek kod: DEMO-{kind}-001</Text>
  <TextInput style={s.input} testID="demo-benefit-code" accessibilityLabel="Sentetik örnek kod" value={code} maxLength={30}
    onChangeText={next=>{setCode(next);setResult(null);setSearched(false);setUnits('');setScenario(null);setReview(false);}} autoCorrect={false}/>
  {action('lookup','Örnek kodu ara',()=>{setResult(demoBenefitAdapter.lookup(kind,code));setSearched(true);setScenario(null);setUnits('');setReview(false);},!code)}
  {searched&&!result?<Text style={s.warning}>Örnek kayıt bulunamadı.</Text>:null}
  {result?<View>
    <Text style={s.text}>{result.label} · Örnek birim: {result.availableUnits}</Text>
    <TextInput style={s.input} testID="demo-benefit-units" accessibilityLabel="Örnek kullanılacak birim" value={units}
      onChangeText={next=>{setUnits(next);setReview(false);}} keyboardType="number-pad" maxLength={8}/>
    {action('ok','Doğrulama başarılı örneği',()=>{setScenario('EXAMPLE_OK');setReview(false);})}
    {action('declined','Doğrulama reddedildi örneği',()=>{setScenario('EXAMPLE_DECLINED');setReview(false);})}
    {action('unknown','Belirsiz doğrulama örneği',()=>{setScenario('EXAMPLE_UNKNOWN');setReview(false);})}
    {action('review','Örnek incelemesini göster',()=>setReview(true),preview===null)}
    {review&&preview?<Text testID="demo-benefit-review-result" style={s.warning}>{preview.scenario==='EXAMPLE_OK'?'Örnek doğrulama sonucu':preview.scenario==='EXAMPLE_UNKNOWN'?'Örnek belirsiz sonuç · Yeniden istek yok':'Örnek ret'} · Birim {preview.units} · Ödeme ve puan kullanımı yapılmadı.</Text>:null}
  </View>:null}
  {action('close','Örnek yöntemi kapat ve sil',()=>{reset();setKind('GIFT');setOpen(false);})}
 </View>;
}
