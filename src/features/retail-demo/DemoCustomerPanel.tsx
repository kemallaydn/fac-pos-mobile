import React,{useState} from 'react';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import {layoutTokens,space,type PosPalette} from '../../design-system/posTheme';
import PosActionButton from '../../design-system/components/PosActionButton';
import {DEMO_DISTRICTS,EMPTY_DEMO_CUSTOMER,EXAMPLE_DEMO_CUSTOMER,selectDemoProvince,validateDemoCustomer,type DemoCustomer} from './demoCustomerModel';

/** No real PII, storage or CRM: closes and erases fixture draft on cancel. */
export default function DemoCustomerPanel({palette}:Readonly<{palette:PosPalette}>){
  const [open,setOpen]=useState(false);
  const [draft,setDraft]=useState<DemoCustomer>(EMPTY_DEMO_CUSTOMER);
  const [attempted,setAttempted]=useState(false);
  const [preview,setPreview]=useState(false);
  const errors=validateDemoCustomer(draft);
  const s=StyleSheet.create({root:{gap:space.sm,padding:space.md,borderWidth:1,borderColor:palette.border,borderRadius:8},
    title:{fontSize:18,fontWeight:'800',color:palette.ink},text:{color:palette.ink},warning:{color:palette.caution,fontWeight:'700'},
    input:{minHeight:layoutTokens.minTouchTarget,borderWidth:1,borderColor:palette.border,color:palette.ink,padding:space.md,borderRadius:8}});
  const action=(id:string,label:string,onPress:()=>void)=><PosActionButton key={id} testID={id} palette={palette} label={label} accessibilityLabel={label} onPress={onPress}/>;
  const clear=()=>{setDraft(EMPTY_DEMO_CUSTOMER);setAttempted(false);setPreview(false);setOpen(false);};
  const change=(field:keyof DemoCustomer,value:string)=>{setPreview(false);setDraft(old=>({...old,[field]:value}));};
  const field=(key:'name'|'email'|'phone'|'identity'|'address',label:string)=><View>
    <Text style={s.text}>{label}</Text>
    <TextInput testID={'demo-customer-'+key} accessibilityLabel={label} style={s.input} value={draft[key]}
      onChangeText={v=>change(key,v)} autoCapitalize="none" autoCorrect={false} maxLength={110}/>
    {attempted&&errors[key]?<Text style={s.warning} testID={'demo-customer-error-'+key} accessibilityLiveRegion="polite">{errors[key]}</Text>:null}
  </View>;
  if(!__DEV__)return null;
  if(!open)return action('demo-customer-open','Örnek müşteri formu',()=>setOpen(true));
  return <View style={s.root} testID="demo-customer-form">
    <Text style={s.title}>Sentetik müşteri formu</Text>
    <Text style={s.warning}>Gerçek kişisel bilgi girmeyin. CRM kaydı oluşturulmaz, gönderilmez veya saklanmaz.</Text>
    {action('demo-customer-fixture','Örnek verileri doldur',()=>{setDraft(EXAMPLE_DEMO_CUSTOMER);setAttempted(false);setPreview(false);})}
    {field('name','Örnek ad')}{field('email','Örnek e-posta')}{field('phone','Örnek telefon')}{field('identity','Örnek kimlik kodu (TCKN/VKN değil)')}
    <Text style={s.text}>Örnek il: {draft.province||'Seçilmedi'}</Text>
    {(['A','B'] as const).map(p=>action('demo-customer-province-'+p,'Örnek il '+p,()=>{setDraft(old=>selectDemoProvince(old,p));setPreview(false);}))}
    {attempted&&errors.province?<Text style={s.warning}>{errors.province}</Text>:null}
    <Text style={s.text}>Örnek ilçe: {draft.district||'Seçilmedi'}</Text>
    {draft.province?DEMO_DISTRICTS[draft.province].map(d=>action('demo-customer-district-'+d,'Örnek ilçe '+d,()=>change('district',d))):null}
    {attempted&&errors.district?<Text style={s.warning} testID="demo-customer-error-district">{errors.district}</Text>:null}
    {field('address','Örnek adres (isteğe bağlı)')}
    {action('demo-customer-preview','Örnek kaydı doğrula',()=>{setAttempted(true);setPreview(Object.keys(errors).length===0);})}
    {preview?<Text testID="demo-customer-verified" style={s.text}>Örnek alanlar geçerli. Müşteri kaydedilmedi.</Text>:null}
    {action('demo-customer-cancel','Vazgeç ve örneği sil',clear)}
  </View>;
}
