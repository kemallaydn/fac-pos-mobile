import React,{useEffect,useRef,useState} from 'react';
import {AppState,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {layoutTokens,space,type PosPalette} from '../../design-system/posTheme';
import {canonicalPosApiOrigin,createPosApiClient,type SaleRecoveryStatus,type SaleRecoveryReconciliation,type ReconciliationReason,type SaleRecoveryEvidencePage,type SaleRecoveryReviewRequestPage,type ReconciliationReviewEntryV1} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope,type PosSessionSnapshot} from '../session/posSessionModel';
import {readScopedSaleRecovery} from '../../infrastructure/sqlite/SaleRecoveryRead';
import {queryScopedSaleRecovery} from './queryScopedSaleRecovery';

type Props=Readonly<{palette:PosPalette;baseUrl:string;session:PosSessionSnapshot;merchantId:string;storeId:string}>;
const CASE_REASONS:Record<ReconciliationReason,string>={
  PAYMENT_UNCERTAIN:'Ödeme sonucu belirsiz',TMS_UNCERTAIN:'Satış kaydı belirsiz',
  TMS_REJECTED:'Satış kaydı reddedildi',LOCAL_ACK_LOST:'Yerel onay kayıp',
  DEVICE_RECOVERY:'Cihaz kurtarma',RECEIPT_UNCERTAIN:'Fiş sonucu belirsiz',
  RECEIPT_REJECTED:'Fiş işlemi reddedildi',SYNC_UNCERTAIN:'Senkronizasyon belirsiz',
  SYNC_REJECTED:'Senkronizasyon reddedildi',
};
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
  const [handoff,setHandoff]=useState<SaleRecoveryReconciliation|null>(null);
  const [evidence,setEvidence]=useState<SaleRecoveryEvidencePage|null>(null);
  const [reviews,setReviews]=useState<SaleRecoveryReviewRequestPage|null>(null);
  const [refreshUnavailable,setRefreshUnavailable]=useState<ReadonlySet<string>>(()=>new Set());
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
      setResult(null);setHandoff(null);setEvidence(null);setReviews(null);setRefreshUnavailable(new Set());setNotice('');setBusy(false);
    };
    reset();
    const sub=AppState.addEventListener('change',state=>{if(state!=='active')reset();});
    return ()=>{invalidate();sub.remove();};
  },[session,merchantId,storeId,baseUrl]);

  function change(setter:(value:string)=>void,value:string) {
    generation.current++;pending.current=false;
    setter(value);setConfirmed(false);setResult(null);setHandoff(null);setEvidence(null);setReviews(null);setRefreshUnavailable(new Set());setNotice('');setBusy(false);
  }

  const scopedValid=allowed && !!origin && UUID.test(terminal.trim());
  const valid=scopedValid && UUID.test(transaction.trim());
  async function query() {
    if(pending.current || !valid || !confirmed || !canQuerySaleRecovery(session,merchantId,storeId))return;
    const token=++generation.current;
    pending.current=true;setBusy(true);setResult(null);setHandoff(null);setEvidence(null);setReviews(null);setRefreshUnavailable(new Set());setNotice('');setConfirmed(false);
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
    pending.current=true;setBusy(true);setResult(null);setHandoff(null);setEvidence(null);setReviews(null);setRefreshUnavailable(new Set());setNotice('');setConfirmed(false);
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

  async function queryCase() {
    if(pending.current || !result?.openReconciliation || !origin ||
        !canQuerySaleRecovery(session,merchantId,storeId))return;
    const token=++generation.current;
    pending.current=true;setBusy(true);setHandoff(null);setEvidence(null);setReviews(null);setRefreshUnavailable(new Set());setNotice('');
    try {
      const next=await createPosApiClient({baseUrl:origin,timeoutMs:8000}).saleRecoveryReconciliation({
        accessToken:session.accessToken,merchantId,storeId,
        terminalId:result.terminalId,clientTransactionId:result.clientTransactionId,
      });
      if(token===generation.current && canQuerySaleRecovery(session,merchantId,storeId))setHandoff(next);
    } catch {
      if(token===generation.current)setNotice('Mutabakat kaydı doğrulanamadı. Bu durum satışın çözümlendiği anlamına gelmez.');
    } finally {
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  const canReviewEvidence=()=>canQuerySaleRecovery(session,merchantId,storeId) &&
    session.context.merchants.some(m=>m.id===merchantId&&m.role==='OWNER'&&m.stores.some(st=>st.id===storeId));

  async function queryEvidence(page:number) {
    if(pending.current||!handoff||!origin||!canReviewEvidence()||
        (page!==0&&(!evidence?.hasNext||page!==evidence.page+1)))return;
    const token=++generation.current;
    pending.current=true;setBusy(true);setEvidence(null);setNotice('');
    try{
      const next=await createPosApiClient({baseUrl:origin,timeoutMs:8000}).saleRecoveryEvidence({
        accessToken:session.accessToken,merchantId,storeId,terminalId:handoff.terminalId,
        clientTransactionId:handoff.clientTransactionId,caseId:handoff.caseId,page,limit:20,
      });
      if(token===generation.current&&canReviewEvidence())setEvidence(next);
    }catch{
      if(token===generation.current)setNotice('Kanıt geçmişi doğrulanamadı. Bu durum ödeme veya mutabakat sonucu değildir.');
    }finally{
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  async function queryReviews(page:number) {
    if(pending.current||!handoff||!origin||!canReviewEvidence()||
        (page!==0&&(!reviews?.hasNext||page!==reviews.page+1)))return;
    const token=++generation.current;
    pending.current=true;setBusy(true);setReviews(null);setRefreshUnavailable(new Set());setNotice('');
    try{
      const next=await createPosApiClient({baseUrl:origin,timeoutMs:8000}).saleRecoveryReviewRequests({
        accessToken:session.accessToken,merchantId,storeId,terminalId:handoff.terminalId,
        clientTransactionId:handoff.clientTransactionId,caseId:handoff.caseId,page,limit:20,
      });
      if(token===generation.current&&canReviewEvidence())setReviews(next);
    }catch{
      if(token===generation.current)setNotice('İnceleme talepleri doğrulanamadı. İşlem blokajı hakkında karar verilemez.');
    }finally{
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  async function refreshReview(entry:ReconciliationReviewEntryV1) {
    if(pending.current||!handoff||!reviews||!origin||!canReviewEvidence()||
        !reviews.entries.some(row=>row.requestId===entry.requestId&&row.evidenceId===entry.evidenceId))return;
    const token=++generation.current;
    pending.current=true;setBusy(true);setRefreshUnavailable(current=>new Set([...current,entry.requestId]));setNotice('');
    try{
      const next=await createPosApiClient({baseUrl:origin,timeoutMs:8000}).saleRecoveryReviewRequestStatus({
        accessToken:session.accessToken,merchantId,storeId,terminalId:handoff.terminalId,
        clientTransactionId:handoff.clientTransactionId,caseId:handoff.caseId,requestId:entry.requestId,
      });
      const row=next.entry;
      if(row.evidenceId!==entry.evidenceId||row.requestedAt!==entry.requestedAt||
          row.expiresAt!==entry.expiresAt||row.ownRequest!==entry.ownRequest||
          (entry.decidedAt!==null&&(row.decidedAt!==entry.decidedAt||row.state!==entry.state)))
        throw new Error('Review request identity changed');
      if(token===generation.current&&canReviewEvidence()){
        setReviews(current=>current?{...current,entries:current.entries.map(old=>
          old.requestId===row.requestId?row:old)}:null);
        setRefreshUnavailable(current=>{const nextUnavailable=new Set(current);nextUnavailable.delete(entry.requestId);return nextUnavailable;});
      }
    }catch{
      if(token===generation.current)setNotice('Talebin güncel durumu doğrulanamadı. Önceki karar güncel kabul edilmemeli.');
    }finally{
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
      onPress={()=>{if(valid&&!pending.current){setConfirmed(true);setResult(null);setHandoff(null);setEvidence(null);setReviews(null);setRefreshUnavailable(new Set());setNotice('');}}}>
      <Text style={s.buttonText}>Kimlikler bu sunucuya ait, doğruladım</Text>
    </Pressable>
    {confirmed ? <Pressable testID="sale-recovery-query" accessibilityRole="button" disabled={!valid||busy}
      accessibilityState={{disabled:!valid||busy}} style={s.button} onPress={()=>{void query();}}>
      <Text style={s.buttonText}>Salt okunur kayıt sorgusu</Text>
    </Pressable>:null}
    {result ? <View testID="sale-recovery-result">
      {flags.map(([label,present])=><Text key={label} style={s.hint}>{label+': '+(present?'Var':'Yok')}</Text>)}
      {result.openReconciliation ? <Pressable testID="sale-recovery-case-query"
        accessibilityRole="button" disabled={busy} accessibilityState={{disabled:busy}}
        style={s.button} onPress={()=>{void queryCase();}}>
        <Text style={s.buttonText}>Açık mutabakat kaydını incele</Text>
      </Pressable>:null}
      {handoff ? <View testID="sale-recovery-case-result">
        <Text style={s.hint}>{'Mutabakat kaydı: '+handoff.caseId}</Text>
        <Text style={s.hint}>{'Neden: '+CASE_REASONS[handoff.reason]}</Text>
        <Text style={s.hint}>{'Açılış: '+new Date(handoff.openedAt).toLocaleString('tr-TR')}</Text>
        <Text style={s.warning}>Durum: Açık. Yetkili inceleme gerekli; yeniden ödeme başlatma.</Text>
        {canReviewEvidence()? <Pressable testID="sale-recovery-reviews-query" accessibilityRole="button"
          disabled={busy} accessibilityState={{disabled:busy}} style={s.button}
          onPress={()=>{void queryReviews(0);}}>
          <Text style={s.buttonText}>Mutabakat inceleme talepleri</Text>
        </Pressable>:null}
        {canReviewEvidence()&&reviews?<View testID="sale-recovery-reviews-result">
          <Text style={s.warning}>İnceleme kararları finansal sonuç veya blokaj kaldırma yetkisi değildir.</Text>
          <Text style={s.hint}>{'Sayfa '+(reviews.page+1)+' · '+reviews.entries.length+' talep'}</Text>
          {reviews.entries.length===0?<Text style={s.hint}>Bu sayfada inceleme talebi yok.</Text>:null}
          {reviews.entries.map(entry=><View key={entry.requestId}>
            <Text style={s.hint}>{refreshUnavailable.has(entry.requestId)?'Güncel durum doğrulanmadı':({
              PENDING:'Bekliyor',EXPIRED:'Süresi doldu',HOLD_APPROVED:'Blokajın sürmesi onaylandı',
              REJECTED:'İnceleme talebi reddedildi',
            })[entry.state]+(entry.ownRequest?' · Kendi talebin':'')}</Text>
            <Text style={s.hint}>{'Talep: '+entry.requestId}</Text>
            <Text style={s.hint}>{'Kanıt: '+entry.evidenceId}</Text>
            <Text style={s.hint}>{'Talep zamanı: '+new Date(entry.requestedAt).toLocaleString('tr-TR')}</Text>
            <Text style={s.hint}>{'Son karar zamanı: '+new Date(entry.expiresAt).toLocaleString('tr-TR')}</Text>
            {entry.decidedAt&&!refreshUnavailable.has(entry.requestId)?<Text style={s.hint}>{'Karar: '+new Date(entry.decidedAt).toLocaleString('tr-TR')}</Text>:null}
            <Pressable testID={'sale-recovery-review-refresh-'+entry.requestId} accessibilityRole="button"
              disabled={busy} accessibilityState={{disabled:busy}} style={s.button}
              onPress={()=>{void refreshReview(entry);}}>
              <Text style={s.buttonText}>Talep durumunu yenile</Text>
            </Pressable>
          </View>)}
          {reviews.hasNext?<Pressable testID="sale-recovery-reviews-next" accessibilityRole="button"
            disabled={busy} accessibilityState={{disabled:busy}} style={s.button}
            onPress={()=>{void queryReviews(reviews.page+1);}}>
            <Text style={s.buttonText}>Sonraki talepler</Text>
          </Pressable>:null}
        </View>:null}
        {canReviewEvidence()? <Pressable testID="sale-recovery-evidence-query" accessibilityRole="button"
          disabled={busy} accessibilityState={{disabled:busy}} style={s.button}
          onPress={()=>{void queryEvidence(0);}}>
          <Text style={s.buttonText}>Kanıt geçmişini incele</Text>
        </Pressable>:null}
        {canReviewEvidence()&&evidence?<View testID="sale-recovery-evidence-result">
          <Text style={s.warning}>Geçmiş gözlemler. Canlı sağlayıcı sonucu değildir; işlem blokajı sürer (HOLD).</Text>
          <Text style={s.hint}>{'Sayfa '+(evidence.page+1)+' · '+evidence.entries.length+' kayıt'}</Text>
          {evidence.entries.length===0?<Text style={s.hint}>Bu sayfada kanıt kaydı yok. Ödeme yapılmadığını göstermez.</Text>:null}
          {evidence.entries.map(entry=><View key={entry.evidenceId}>
            <Text style={s.hint}>{(entry.providerKind==='ACQUIRER'?'Banka':'TMS')+' · '+({
              CAPTURED:'Tahsilat gözlemi',DECLINED:'Ret gözlemi',RECORDED:'Kayıt gözlemi',
              REJECTED:'Kayıt ret gözlemi',PENDING:'Bekleyen gözlem',
            })[entry.observation]}</Text>
            <Text style={s.hint}>{'Gözlem: '+new Date(entry.observedAt).toLocaleString('tr-TR')}</Text>
            <Text style={s.hint}>{'Kayıt: '+new Date(entry.recordedAt).toLocaleString('tr-TR')}</Text>
            <Text style={s.hint}>{'Kanıt: '+entry.evidenceId}</Text>
          </View>)}
          {evidence.hasNext?<Pressable testID="sale-recovery-evidence-next" accessibilityRole="button"
            disabled={busy} accessibilityState={{disabled:busy}} style={s.button}
            onPress={()=>{void queryEvidence(evidence.page+1);}}>
            <Text style={s.buttonText}>Sonraki kayıtlar</Text>
          </Pressable>:null}
        </View>:null}
      </View>:null}
      <Text style={s.warning}>Kayıt varlığı veya yokluğu banka sonucu değildir. Tekrar ödeme, iade veya yerel kayıt silme yetkisi vermez.</Text>
    </View>:null}
    {notice ? <Text testID="sale-recovery-notice" accessibilityLiveRegion="polite" style={s.warning}>{notice}</Text>:null}
  </View>;
}
