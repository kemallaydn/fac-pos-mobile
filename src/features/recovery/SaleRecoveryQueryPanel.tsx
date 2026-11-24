import React,{useEffect,useRef,useState} from 'react';
import {AppState,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {layoutTokens,space,type PosPalette} from '../../design-system/posTheme';
import {canonicalPosApiOrigin,createPosApiClient,type SaleRecoveryStatus} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope,type PosSessionSnapshot} from '../session/posSessionModel';
import {readScopedSaleRecovery} from '../../infrastructure/sqlite/SaleRecoveryRead';
import {queryScopedSaleRecovery} from './queryScopedSaleRecovery';

type Props=Readonly<{palette:PosPalette;baseUrl:string;session:PosSessionSnapshot;merchantId:string;storeId:string}>;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function canQuerySaleRecovery(session:PosSessionSnapshot,merchantId:string,storeId:string) {
  return sessionHasValidScope(session) && session.context.merchants.some(m=>
    m.id===merchantId && (m.role==='OWNER'||m.role==='MANAGER') && m.stores.some(s=>s.id===storeId));
}

export default function SaleRecoveryQueryPanel({palette,baseUrl,session,merchantId,storeId}:Props) {
  const [terminal,setTerminal]=useState('');
  const [transaction,setTransaction]=useState('');
  const [confirmed,setConfirmed]=useState(false);
  const [result,setResult]=useState<SaleRecoveryStatus|null>(null);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const generation=useRef(0);
  const pending=useRef(false);
  const allowed=canQuerySaleRecovery(session,merchantId,storeId);
  let origin='';
  try {origin=canonicalPosApiOrigin(baseUrl.trim());} catch { /* invalid origin blocks query */ }

  useEffect(()=>{
    const invalidate=()=>{generation.current++;pending.current=false;};
    const reset=()=>{
      invalidate();setTerminal('');setTransaction('');setConfirmed(false);
      setResult(null);setNotice('');setBusy(false);
    };
    reset();
    const sub=AppState.addEventListener('change',state=>{if(state!=='active')reset();});
    return ()=>{invalidate();sub.remove();};
  },[session,merchantId,storeId,baseUrl]);

  function change(setter:(value:string)=>void,value:string) {
    generation.current++;pending.current=false;
    setter(value);setConfirmed(false);setResult(null);setNotice('');setBusy(false);
  }

  const scopedValid=allowed && !!origin && UUID.test(terminal.trim());
  const valid=scopedValid && UUID.test(transaction.trim());
  async function query() {
    if(pending.current || !valid || !confirmed || !canQuerySaleRecovery(session,merchantId,storeId))return;
    const token=++generation.current;
    pending.current=true;setBusy(true);setResult(null);setNotice('');setConfirmed(false);
    try {
      const next=await createPosApiClient({baseUrl:origin,timeoutMs:8000}).saleRecoveryStatus({
        accessToken:session.accessToken,merchantId,storeId,terminalId:terminal.trim(),clientTransactionId:transaction.trim(),
      });
      if(token===generation.current && canQuerySaleRecovery(session,merchantId,storeId))setResult(next);
    } catch {
      if(token===generation.current)setNotice('Sunucu kaydı doğrulanamadı. Bu durum ödeme yapılmadığı anlamına gelmez.');
    } finally {
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  async function queryLocal() {
    if(pending.current || !scopedValid || !canQuerySaleRecovery(session,merchantId,storeId))return;
    const token=++generation.current;
    pending.current=true;setBusy(true);setResult(null);setNotice('');setConfirmed(false);
    try {
      const next=await queryScopedSaleRecovery({baseUrl:origin,session,merchantId,storeId,terminalId:terminal.trim()}, {
        client:createPosApiClient({baseUrl:origin,timeoutMs:8000}),
        read:readScopedSaleRecovery,
        isCurrent:()=>token===generation.current && AppState.currentState!=='background' && AppState.currentState!=='inactive',
      });
      if(token===generation.current && canQuerySaleRecovery(session,merchantId,storeId)){
        setResult(next);
        if(next===null)setNotice('Cihazda eşleşen kayıt yok. Bu durum banka sonucu değildir.');
      }
    } catch {
      if(token===generation.current)setNotice('Cihaz kaydı güvenli biçimde doğrulanamadı. Yeniden ödeme veya kayıt silme yapılamaz.');
    } finally {
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  if(!allowed)return null;
  const s=StyleSheet.create({
    card:{borderWidth:1,borderColor:palette.border,backgroundColor:palette.surface,borderRadius:16,padding:space.lg,marginTop:space.lg},
    title:{color:palette.ink,fontWeight:'800',fontSize:18},
    hint:{color:palette.muted,lineHeight:21,marginTop:space.sm},
    warning:{color:palette.caution,lineHeight:21,marginTop:space.sm},
    input:{borderWidth:1,borderColor:palette.border,borderRadius:10,color:palette.ink,minHeight:layoutTokens.minTouchTarget,paddingHorizontal:space.md,marginTop:space.sm},
    button:{borderWidth:1,borderColor:palette.border,borderRadius:10,minHeight:layoutTokens.minTouchTarget,justifyContent:'center',paddingHorizontal:space.md,marginTop:space.md},
    buttonText:{color:palette.ink,fontWeight:'700'},
  });
  const flags=result?[
    ['Fiyat teklifi kaydı',result.quoteBound],
    ['Ödeme hareketi günlüğü',result.tenderJournalPresent],
    ['Satış yaşam döngüsü günlüğü',result.lifecycleJournalPresent],
    ['Yerel iptal kaydı',result.localCancellationRecorded],
    ['Açık mutabakat kaydı',result.openReconciliation],
  ] as const:[];
  return <View testID="sale-recovery-query-panel" style={s.card}>
    <Text style={s.title}>Sunucudaki satış kaydını sorgula</Text>
    <Text style={s.hint}>{'Sunucu: '+(origin||'Geçersiz adres')+' · Mağaza: '+storeId}</Text>
    <Text style={s.warning}>Yalnızca bu sunucu ve mağazadan doğrulanmış kayıt kimliklerini gir. Cihazdaki eski kayıtlar otomatik aktarılmaz.</Text>
    <TextInput testID="sale-recovery-terminal" accessibilityLabel="Terminal UUID" style={s.input}
      autoCapitalize="none" autoCorrect={false} maxLength={36} value={terminal} editable={!busy}
      placeholder="Terminal UUID" onChangeText={value=>change(setTerminal,value)}/>
    <Pressable testID="sale-recovery-local-query" accessibilityRole="button" disabled={!scopedValid||busy}
      accessibilityState={{disabled:!scopedValid||busy}} style={s.button} onPress={()=>{void queryLocal();}}>
      <Text style={s.buttonText}>Cihazdaki eşleşen kaydı sunucuda sorgula</Text>
    </Pressable>
    <Text style={s.hint}>Terminal güncel yetkiyle doğrulanır; yalnızca aynı kullanıcı, sunucu ve mağazaya bağlı cihaz kaydı sorgulanır. Eski veya uyuşmayan kayıtlar aktarılmaz.</Text>
    <TextInput testID="sale-recovery-transaction" accessibilityLabel="İşlem UUID" style={s.input}
      autoCapitalize="none" autoCorrect={false} maxLength={36} value={transaction} editable={!busy}
      placeholder="İşlem UUID" onChangeText={value=>change(setTransaction,value)}/>
    <Pressable testID="sale-recovery-confirm" accessibilityRole="button" disabled={!valid||busy}
      accessibilityState={{disabled:!valid||busy}} style={s.button}
      onPress={()=>{if(valid&&!pending.current){setConfirmed(true);setResult(null);setNotice('');}}}>
      <Text style={s.buttonText}>Kimlikler bu sunucuya ait, doğruladım</Text>
    </Pressable>
    {confirmed ? <Pressable testID="sale-recovery-query" accessibilityRole="button" disabled={!valid||busy}
      accessibilityState={{disabled:!valid||busy}} style={s.button} onPress={()=>{void query();}}>
      <Text style={s.buttonText}>Salt okunur kayıt sorgusu</Text>
    </Pressable>:null}
    {result ? <View testID="sale-recovery-result">
      {flags.map(([label,present])=><Text key={label} style={s.hint}>{label+': '+(present?'Var':'Yok')}</Text>)}
      <Text style={s.warning}>Kayıt varlığı veya yokluğu banka sonucu değildir. Tekrar ödeme, iade veya yerel kayıt silme yetkisi vermez.</Text>
    </View>:null}
    {notice ? <Text testID="sale-recovery-notice" accessibilityLiveRegion="polite" style={s.warning}>{notice}</Text>:null}
  </View>;
}
