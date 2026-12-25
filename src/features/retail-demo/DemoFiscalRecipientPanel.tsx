import React,{useState} from 'react';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import {layoutTokens,space,type PosPalette} from '../../design-system/posTheme';
import PosActionButton from '../../design-system/components/PosActionButton';
import {formatDemoMinor} from './retailDemoModel';

type DemoRule=Readonly<{version:string;currency:'TRY';minorDigits:2;requiredFromMinor:number}>;
export const EXAMPLE_RECIPIENT_RULE:DemoRule={version:'DEMO-RULE-1',currency:'TRY',minorDigits:2,requiredFromMinor:12345};
type Kind='INDIVIDUAL'|'COMPANY';
export function demoRecipientRules(rule:DemoRule,total:number,kind:Kind,name:string,id:string){
 if(!rule.version.startsWith('DEMO-')||rule.currency!=='TRY'||rule.minorDigits!==2||
   !Number.isSafeInteger(total)||total<0||total>999999999||!Number.isSafeInteger(rule.requiredFromMinor)||rule.requiredFromMinor<=0||rule.requiredFromMinor>999999999)return null;
 const required=total>=rule.requiredFromMinor;
 const nameValid=(!required&&name==='')||/^Örnek [\p{L} ]{1,50}$/u.test(name);
 const pattern=kind==='COMPANY'?/^DEMO-COMPANY-[0-9]{3}$/:/^DEMO-PERSON-[0-9]{3}$/;
 const idValid=(!required&&id==='')||pattern.test(id);
 return {required,nameValid,idValid};
}
/** Rehearsal only. Rule is a fictitious, explicitly injected fixture, not law. */
export default function DemoFiscalRecipientPanel({palette,total,rule}:Readonly<{palette:PosPalette;total:number;rule:DemoRule}>){
 return __DEV__?<RecipientEntry key={JSON.stringify([rule,total])} palette={palette} total={total} rule={rule}/>:null;
}
function RecipientEntry({palette,total,rule}:Readonly<{palette:PosPalette;total:number;rule:DemoRule}>){
 const [open,setOpen]=useState(false);
 const [kind,setKind]=useState<Kind>('INDIVIDUAL');
 const [name,setName]=useState('');
 const [id,setId]=useState('');
 const [preference,setPreference]=useState<'PRINT'|'NO_PRINT'|null>(null);
 const [review,setReview]=useState(false);
 const [attempt,setAttempt]=useState(false);
 const rules=demoRecipientRules(rule,total,kind,name,id);
 const s=StyleSheet.create({root:{gap:space.sm,padding:space.md,borderWidth:1,borderColor:palette.border,borderRadius:8},
  text:{color:palette.ink},title:{color:palette.ink,fontSize:17,fontWeight:'800'},warning:{color:palette.caution,fontWeight:'700'},
  input:{minHeight:layoutTokens.minTouchTarget,borderWidth:1,borderColor:palette.border,color:palette.ink,padding:space.sm,borderRadius:8}});
 const action=(key:string,label:string,onPress:()=>void)=><PosActionButton testID={'demo-fiscal-'+key} palette={palette} label={label} accessibilityLabel={label} onPress={onPress}/>;
 const clear=()=>{setName('');setId('');setPreference(null);setReview(false);setAttempt(false);};
 const changeKind=(next:Kind)=>{if(next!==kind){clear();setKind(next);}};
 if(!open)return action('open','Örnek belge alıcı formu',()=>setOpen(true));
 return <View testID="demo-fiscal-form" style={s.root}>
  <Text style={s.title}>Örnek alıcı ve çıktı tercihi</Text>
  <Text style={s.warning}>Mali belge düzenlenmez. Gerçek VKN/TCKN veya alıcı bilgisi girmeyin; eşik yalnız test örneğidir.</Text>
  {rules?<Text testID="demo-fiscal-rule" style={s.text}>{rule.version} · Örnek eşik: {formatDemoMinor(rule.requiredFromMinor)} · {rules.required?'Alanlar zorunlu (örnek)':'Alanlar isteğe bağlı (örnek)'}</Text>:<Text style={s.warning}>Örnek kural doğrulanamadı.</Text>}
  {action('individual','Örnek bireysel alıcı',()=>changeKind('INDIVIDUAL'))}
  {action('company','Örnek kurumsal alıcı',()=>changeKind('COMPANY'))}
  <Text style={s.text}>{kind==='COMPANY'?'Örnek unvan':'Örnek ad'}</Text>
  <TextInput style={s.input} testID="demo-fiscal-name" accessibilityLabel="Örnek alıcı adı veya unvanı" value={name} maxLength={60}
    onChangeText={next=>{setName(next);setReview(false);}} autoCorrect={false}/>
  {attempt&&rules&&!rules.nameValid?<Text testID="demo-fiscal-name-error" style={s.warning}>Örnek ile başlayan ad veya unvan kullan.</Text>:null}
  <Text style={s.text}>{kind==='COMPANY'?'Örnek kurum kodu (VKN değil)':'Örnek kişi kodu (TCKN değil)'}</Text>
  <TextInput style={s.input} testID="demo-fiscal-id" accessibilityLabel="Örnek kimlik kodu" value={id} maxLength={30}
    onChangeText={next=>{setId(next);setReview(false);}} autoCorrect={false} autoCapitalize="characters"/>
  {attempt&&rules&&!rules.idValid?<Text testID="demo-fiscal-id-error" style={s.warning}>Yalnız seçilen türe ait DEMO kodu kullan.</Text>:null}
  {action('fixture','Örnek alanları doldur',()=>{setName(kind==='COMPANY'?'Örnek Şirket':'Örnek Kişi');setId(kind==='COMPANY'?'DEMO-COMPANY-001':'DEMO-PERSON-001');setReview(false);})}
  {action('print-pref','Örnek basılı çıktı tercihi',()=>{setPreference('PRINT');setReview(false);})}
  {action('no-print-pref','Örnek basılı çıktı istemiyorum',()=>{setPreference('NO_PRINT');setReview(false);})}
  <Text style={s.text}>Örnek tercih: {preference==='PRINT'?'Basılı':preference==='NO_PRINT'?'Basılı değil':'Seçilmedi'}</Text>
  {action('review','Alıcı örneğini incele',()=>{setAttempt(true);setReview(!!rules&&rules.nameValid&&rules.idValid);})}
  {review?<Text testID="demo-fiscal-review-result" style={s.warning}>Örnek form doğrulandı · Mali belge düzenlenmedi · Yazıcıya gönderilmedi.</Text>:null}
  {action('cancel','Formu kapat ve örneği sil',()=>{clear();setKind('INDIVIDUAL');setOpen(false);})}
 </View>;
}
