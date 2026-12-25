import React,{useRef,useState} from 'react';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import {layoutTokens,space,type PosPalette} from '../../design-system/posTheme';
import PosActionButton from '../../design-system/components/PosActionButton';

type PartyKind='customer'|'seller';
type DemoParty=Readonly<{id:string;name:string;keys:readonly string[]}>;
const PARTIES:Readonly<Record<PartyKind,readonly DemoParty[]>>={
 customer:[{id:'DEMO-C1',name:'Örnek müşteri A',keys:['DEMO-CARD-001','0000000001']},
   {id:'DEMO-C2',name:'Örnek müşteri B',keys:['DEMO-CARD-002','0000000002']}],
 seller:[{id:'DEMO-S1',name:'Örnek satıcı A',keys:['DEMO-S1']},{id:'DEMO-S2',name:'Örnek satıcı B',keys:['DEMO-S2']}],
};
export function lookupDemoParty(kind:PartyKind,raw:string):readonly DemoParty[]{
  if(typeof raw!=='string'||raw.length>60||raw!==raw.trim()||raw==='')return [];
  return PARTIES[kind].filter(p=>p.keys.includes(raw)||kind==='seller'&&p.name.toLocaleLowerCase('tr-TR').includes(raw.toLocaleLowerCase('tr-TR')));
}
/** In-memory development-only selector; no PII or real authorization. */
export default function DemoPartySelector({palette,kind,id,locked=false}:Readonly<{palette:PosPalette;kind:PartyKind;id:string;locked?:boolean}>){
  const [query,setQuery]=useState('');
  const [results,setResults]=useState<readonly DemoParty[]|null>(null);
  const [selected,setSelected]=useState<DemoParty|null>(null);
  const [open,setOpen]=useState(false);
  const live=useRef({query,results,open,locked});
  live.current={query,results,open,locked};
  const prefix='demo-party-'+id;
  const s=StyleSheet.create({root:{padding:space.sm,gap:space.sm,borderWidth:1,borderColor:palette.border,borderRadius:8},
    text:{color:palette.ink,fontSize:15},hint:{color:palette.caution},input:{minHeight:layoutTokens.minTouchTarget,borderWidth:1,borderColor:palette.border,color:palette.ink,borderRadius:8,padding:space.sm}});
  const title=kind==='seller'?'Örnek satıcı':'Örnek müşteri';
  const action=(suffix:string,label:string,onPress:()=>void,disabled=false)=>disabled
    ?<PosActionButton testID={prefix+'-'+suffix} palette={palette} label={label} accessibilityLabel={label} disabled/>
    :<PosActionButton testID={prefix+'-'+suffix} palette={palette} label={label} accessibilityLabel={label} onPress={onPress}/>;
  const clearSearch=()=>{live.current={...live.current,query:'',results:null,open:false};setQuery('');setResults(null);setOpen(false);};
  if(!__DEV__)return null;
  return <View style={s.root} testID={prefix}>
    <Text style={s.text}>{title}: {selected?.name??'Seçilmedi'}</Text>
    {action('open',title+' seç',()=>{if(!live.current.locked)setOpen(true);},locked)}
    {selected?action('clear',title+' seçimini kaldır',()=>{if(!live.current.locked){setSelected(null);clearSearch();}},locked):null}
    {open&&!locked?<View>
      <Text style={s.hint}>{kind==='customer'?'Yalnız DEMO-CARD-001/002 veya 0000000001/2 örnek numaraları.':'Yalnız DEMO-S1/S2 veya örnek satıcı adı.'}</Text>
      <TextInput style={s.input} testID={prefix+'-query'} accessibilityLabel={title+' arama'} value={query}
        onChangeText={next=>{if(!live.current.locked&&live.current.open){live.current={...live.current,query:next,results:null};setQuery(next);setResults(null);}}} autoCorrect={false} autoCapitalize="none" maxLength={61}/>
      {action('search','Örnekleri ara',()=>{if(!live.current.locked&&live.current.open&&live.current.query===query)setResults(lookupDemoParty(kind,query));},query.length===0)}
      {results?.length===0?<Text style={s.hint}>Örnek sonuç bulunamadı.</Text>:null}
      {results?.map(p=><View key={p.id}>{action('choose-'+p.id,p.name,()=>{if(!live.current.locked&&live.current.open&&live.current.results===results){setSelected(p);clearSearch();}})}</View>)}
      {action('cancel','Aramayı iptal et',clearSearch)}
    </View>:null}
  </View>;
}
