import React,{useEffect,useRef,useState} from 'react';
import {AppState,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {useRecoveryReadScope} from './useRecoveryReadScope';
import {layoutTokens,space,type PosPalette} from '../../design-system/posTheme';
import {canonicalPosApiOrigin,createPosApiClient,type SaleRecoveryStatus,type SaleRecoveryReconciliation,type ReconciliationReason,type SaleRecoveryEvidencePage,type SaleRecoveryReviewPage,type SaleRecoveryReviewEntry} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope,type PosSessionSnapshot} from '../session/posSessionModel';
import {readScopedSaleRecovery} from '../../infrastructure/sqlite/SaleRecoveryRead';
import {queryScopedSaleRecovery} from './queryScopedSaleRecovery';
import HoldReviewRecoveryPanel from './HoldReviewRecoveryPanel';
import HoldReviewSubmissionPanel from './HoldReviewSubmissionPanel';
import {getRuntimeHoldReviewJournal} from '../../infrastructure/sqlite/RuntimeHoldReviewJournal';
import {verifyHoldReviewPreview,type HoldReviewPreview} from './verifyHoldReviewPreview';
import {readPendingHoldReview} from '../../infrastructure/sqlite/HoldReviewRead';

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
  const [reviews,setReviews]=useState<SaleRecoveryReviewPage|null>(null);
  const [checkedReview,setCheckedReview]=useState<SaleRecoveryReviewEntry|null>(null);
  const [preview,setPreview]=useState<HoldReviewPreview|null>(null);
  const [previewVerified,setPreviewVerified]=useState(false);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const {scope,current:currentScope}=useRecoveryReadScope(session,merchantId,storeId,baseUrl);
  const [boundScope,setBoundScope]=useState(scope);
  const generation=useRef(0);
  const pending=useRef(false);
  const intent=useRef(0);
  const [renderIntent,setRenderIntent]=useState(0);
  const retireIntent=()=>{intent.current++;setRenderIntent(intent.current);};
  const [foregroundEpoch,setForegroundEpoch]=useState(0);
  const mounted=useRef(true);
  const lifecycle=useRef({active:AppState.currentState==='active',epoch:0});
  const inForeground=()=>boundScope===scope&&currentScope()&&mounted.current&&lifecycle.current.active&&lifecycle.current.epoch===foregroundEpoch&&AppState.currentState==='active';
  const currentIntent=()=>inForeground()&&renderIntent===intent.current;
  const allowed=canQuerySaleRecovery(session,merchantId,storeId);
  const holdSubmissionAvailable=!!getRuntimeHoldReviewJournal();
  let origin='';
  try {origin=canonicalPosApiOrigin(baseUrl.trim());} catch { /* invalid origin blocks query */ }

  useEffect(()=>{
    mounted.current=true;
    const invalidate=()=>{generation.current++;pending.current=false;};
    const reset=()=>{
      invalidate();retireIntent();setTerminal('');setTransaction('');setConfirmed(false);
      setResult(null);setHandoff(null);setEvidence(null);setPreview(null);setPreviewVerified(false);setReviews(null);setCheckedReview(null);setNotice('');setBusy(false);
    };
    reset();setBoundScope(scope);
    const sub=AppState.addEventListener('change',state=>{
      const active=state==='active';
      if(lifecycle.current.active===active)return;
      lifecycle.current={active,epoch:lifecycle.current.epoch+1};
      setForegroundEpoch(lifecycle.current.epoch);reset();
    });
    return ()=>{mounted.current=false;invalidate();sub.remove();};
  },[scope]);

  function change(setter:(value:string)=>void,value:string) {
    if(!inForeground())return;
    generation.current++;pending.current=false;retireIntent();
    setter(value);setConfirmed(false);setResult(null);setHandoff(null);setEvidence(null);setPreview(null);setPreviewVerified(false);setReviews(null);setCheckedReview(null);setNotice('');setBusy(false);
  }

  const scopedValid=allowed && !!origin && UUID.test(terminal.trim());
  const valid=scopedValid && UUID.test(transaction.trim());
  async function query() {
    if(!currentIntent()||pending.current || !valid || !confirmed || !canQuerySaleRecovery(session,merchantId,storeId))return;
    retireIntent();
    const token=++generation.current;
    pending.current=true;setBusy(true);setResult(null);setHandoff(null);setEvidence(null);setPreview(null);setPreviewVerified(false);setReviews(null);setCheckedReview(null);setNotice('');setConfirmed(false);
    try {
      const next=await createPosApiClient({baseUrl:origin,timeoutMs:8000}).saleRecoveryStatus({
        accessToken:session.accessToken,merchantId,storeId,terminalId:terminal.trim(),clientTransactionId:transaction.trim(),
      });
      if(token===generation.current&&inForeground() && canQuerySaleRecovery(session,merchantId,storeId))setResult(next);
    } catch {
      if(token===generation.current&&inForeground())setNotice('Sunucu kaydı doğrulanamadı. Bu durum ödeme yapılmadığı anlamına gelmez.');
    } finally {
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  async function queryLocal() {
    if(!currentIntent()||pending.current || !scopedValid || !canQuerySaleRecovery(session,merchantId,storeId))return;
    retireIntent();
    const token=++generation.current;
    pending.current=true;setBusy(true);setResult(null);setHandoff(null);setEvidence(null);setPreview(null);setPreviewVerified(false);setReviews(null);setCheckedReview(null);setNotice('');setConfirmed(false);
    try {
      const next=await queryScopedSaleRecovery({baseUrl:origin,session,merchantId,storeId,terminalId:terminal.trim()}, {
        client:createPosApiClient({baseUrl:origin,timeoutMs:8000}),
        read:readScopedSaleRecovery,
        isCurrent:()=>token===generation.current&&inForeground(),
      });
      if(token===generation.current&&inForeground() && canQuerySaleRecovery(session,merchantId,storeId)){
        setResult(next);
        if(next===null)setNotice('Cihazda eşleşen kayıt yok. Bu durum banka sonucu değildir.');
      }
    } catch {
      if(token===generation.current&&inForeground())setNotice('Cihaz kaydı güvenli biçimde doğrulanamadı. Yeniden ödeme veya kayıt silme yapılamaz.');
    } finally {
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  async function queryCase() {
    if(!currentIntent()||pending.current || !result?.openReconciliation || !origin ||
        !canQuerySaleRecovery(session,merchantId,storeId))return;
    retireIntent();
    const token=++generation.current;
    pending.current=true;setBusy(true);setHandoff(null);setEvidence(null);setPreview(null);setPreviewVerified(false);setReviews(null);setCheckedReview(null);setNotice('');
    try {
      const next=await createPosApiClient({baseUrl:origin,timeoutMs:8000}).saleRecoveryReconciliation({
        accessToken:session.accessToken,merchantId,storeId,
        terminalId:result.terminalId,clientTransactionId:result.clientTransactionId,
      });
      if(token===generation.current&&inForeground() && canQuerySaleRecovery(session,merchantId,storeId))setHandoff(next);
    } catch {
      if(token===generation.current&&inForeground())setNotice('Mutabakat kaydı doğrulanamadı. Bu durum satışın çözümlendiği anlamına gelmez.');
    } finally {
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  const canReviewEvidence=()=>canQuerySaleRecovery(session,merchantId,storeId) &&
    session.context.merchants.some(m=>m.id===merchantId&&m.role==='OWNER'&&m.stores.some(st=>st.id===storeId));

  async function queryEvidence(page:number) {
    if(!currentIntent()||pending.current||!handoff||!origin||!canReviewEvidence()||
        (page!==0&&(!evidence?.hasNext||page!==evidence.page+1)))return;
    retireIntent();
    const token=++generation.current;
    pending.current=true;setBusy(true);setEvidence(null);setPreview(null);setPreviewVerified(false);setReviews(null);setCheckedReview(null);setNotice('');
    try{
      const next=await createPosApiClient({baseUrl:origin,timeoutMs:8000}).saleRecoveryEvidence({
        accessToken:session.accessToken,merchantId,storeId,terminalId:handoff.terminalId,
        clientTransactionId:handoff.clientTransactionId,caseId:handoff.caseId,page,limit:20,
      });
      if(token===generation.current&&inForeground()&&canReviewEvidence())setEvidence(next);
    }catch{
      if(token===generation.current&&inForeground())setNotice('Kanıt geçmişi doğrulanamadı. Bu durum ödeme veya mutabakat sonucu değildir.');
    }finally{
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  function selectPreview(evidenceId:string) {
    if(!currentIntent()||pending.current||!handoff||!evidence||!canReviewEvidence()||!origin)return;
    const entry=evidence.entries.find(row=>row.evidenceId===evidenceId&&row.disposition==='HOLD');
    if(!entry)return;
    retireIntent();setPreview({handoff,entry,page:evidence.page,limit:20});setPreviewVerified(false);setNotice('');
  }
  async function verifyPreview(){
    if(!currentIntent()||pending.current||!preview||!origin||!canReviewEvidence())return;
    retireIntent();
    const token=++generation.current;
    const current=()=>token===generation.current&&inForeground();
    pending.current=true;setBusy(true);setPreviewVerified(false);setNotice('');
    try{
      await verifyHoldReviewPreview({origin,session,merchantId,storeId,preview},{
        client:createPosApiClient({baseUrl:origin,timeoutMs:8000}),read:readPendingHoldReview,isCurrent:current,
      });
      if(current()&&canReviewEvidence())setPreviewVerified(true);
    }catch{
      if(current()){setPreview(null);setNotice('Talep önizlemesi doğrulanamadı. Kanıt geçmişini yenile; işlem blokajı sürer.');}
    }finally{
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  async function queryReviews(page:number) {
    if(!currentIntent()||pending.current||!handoff||!origin||!canReviewEvidence()||
        (page!==0&&(!reviews?.hasNext||page!==reviews.page+1)))return;
    retireIntent();
    const token=++generation.current;
    pending.current=true;setBusy(true);setReviews(null);setCheckedReview(null);setPreview(null);setPreviewVerified(false);setNotice('');
    try{
      const next=await createPosApiClient({baseUrl:origin,timeoutMs:8000}).saleRecoveryReviewRequests({
        accessToken:session.accessToken,merchantId,storeId,terminalId:handoff.terminalId,
        clientTransactionId:handoff.clientTransactionId,caseId:handoff.caseId,page,limit:20,
      });
      if(token===generation.current&&inForeground()&&canReviewEvidence())setReviews(next);
    }catch{
      if(token===generation.current&&inForeground())setNotice('İnceleme talepleri doğrulanamadı. İşlem blokajı sürer.');
    }finally{
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }
  async function queryReviewStatus(entry:SaleRecoveryReviewEntry) {
    if(!currentIntent()||pending.current||!handoff||!origin||!canReviewEvidence()||
        !reviews?.entries.some(row=>row.requestId===entry.requestId))return;
    retireIntent();
    const token=++generation.current;
    pending.current=true;setBusy(true);setCheckedReview(null);setPreview(null);setPreviewVerified(false);setNotice('');
    try{
      const next=await createPosApiClient({baseUrl:origin,timeoutMs:8000}).saleRecoveryReviewStatus({
        accessToken:session.accessToken,merchantId,storeId,terminalId:handoff.terminalId,
        clientTransactionId:handoff.clientTransactionId,caseId:handoff.caseId,requestId:entry.requestId,
      });
      if(next.entry.evidenceId.toLowerCase()!==entry.evidenceId.toLowerCase()||
          next.entry.ownRequest!==entry.ownRequest||next.entry.requestedAt!==entry.requestedAt||
          next.entry.expiresAt!==entry.expiresAt)throw new Error('Review identity mismatch');
      if(token===generation.current&&inForeground()&&canReviewEvidence())setCheckedReview(next.entry);
    }catch{
      if(token===generation.current&&inForeground())setNotice('Talep durumu doğrulanamadı. İşlem blokajı sürer.');
    }finally{
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }
  const reviewLabels:Record<SaleRecoveryReviewEntry['state'],string>={
    PENDING:'Bekliyor',EXPIRED:'Süresi doldu',HOLD_APPROVED:'Blokaj onaylandı',REJECTED:'İnceleme talebi reddedildi',
  };
  if(!allowed||!inForeground())return null;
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
    {canReviewEvidence()?(holdSubmissionAvailable?
      <HoldReviewSubmissionPanel palette={palette} baseUrl={baseUrl} session={session}
        merchantId={merchantId} storeId={storeId} preview={previewVerified?preview:null}
        onPreviewConsumed={selected=>{if(preview===selected){setPreview(null);setPreviewVerified(false);}}}/>
      :<HoldReviewRecoveryPanel palette={palette} baseUrl={baseUrl} session={session}
        merchantId={merchantId} storeId={storeId}/>):null}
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
      onPress={()=>{if(currentIntent()&&valid&&!pending.current){retireIntent();setConfirmed(true);setResult(null);setHandoff(null);setEvidence(null);setPreview(null);setPreviewVerified(false);setReviews(null);setCheckedReview(null);setNotice('');}}}>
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
        {canReviewEvidence()? <Pressable testID="sale-recovery-evidence-query" accessibilityRole="button"
          disabled={busy} accessibilityState={{disabled:busy}} style={s.button}
          onPress={()=>{void queryEvidence(0);}}>
          <Text style={s.buttonText}>Kanıt geçmişini incele</Text>
        </Pressable>:null}
        {canReviewEvidence()?<Pressable testID="sale-recovery-review-query" accessibilityRole="button"
          disabled={busy} accessibilityState={{disabled:busy}} style={s.button}
          onPress={()=>{void queryReviews(0);}}>
          <Text style={s.buttonText}>İnceleme talebi geçmişi</Text>
        </Pressable>:null}
        {canReviewEvidence()&&reviews?<View testID="sale-recovery-review-result">
          <Text style={s.warning}>Yerel inceleme kararlarıdır. Onay, blokajı kaldırmaz; banka veya TMS sonucu değildir.</Text>
          <Text style={s.hint}>{'Sayfa '+(reviews.page+1)+' · '+reviews.entries.length+' kayıt'}</Text>
          {reviews.entries.length===0?<Text style={s.hint}>Bu sayfada talep yok. İşlem blokajı sürer.</Text>:null}
          {reviews.entries.map(entry=><View key={entry.requestId}>
            <Text style={s.hint}>{reviewLabels[entry.state]+(entry.ownRequest?' · Kendi talebin':' · Diğer talep')}</Text>
            <Text style={s.hint}>{'Talep: '+entry.requestId}</Text>
            <Text style={s.hint}>{'Kanıt: '+entry.evidenceId}</Text>
            <Text style={s.hint}>{'Talep zamanı: '+new Date(entry.requestedAt).toLocaleString('tr-TR')}</Text>
            <Text style={s.hint}>{'Son geçerlilik: '+new Date(entry.expiresAt).toLocaleString('tr-TR')}</Text>
            <Pressable testID={'sale-recovery-review-status-'+entry.requestId} accessibilityRole="button"
              disabled={busy} accessibilityState={{disabled:busy}} style={s.button}
              onPress={()=>{void queryReviewStatus(entry);}}>
              <Text style={s.buttonText}>Talep durumunu doğrula</Text>
            </Pressable>
          </View>)}
          {checkedReview?<View testID="sale-recovery-review-status-result">
            <Text style={s.hint}>{'Doğrulanan talep: '+checkedReview.requestId}</Text>
            <Text style={s.warning}>{reviewLabels[checkedReview.state]+' · İşlem blokajı sürer.'}</Text>
          </View>:null}
          {reviews.hasNext?<Pressable testID="sale-recovery-review-next" accessibilityRole="button"
            disabled={busy} accessibilityState={{disabled:busy}} style={s.button}
            onPress={()=>{void queryReviews(reviews.page+1);}}>
            <Text style={s.buttonText}>Sonraki talepler</Text>
          </Pressable>:null}
        </View>:null}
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
            <Pressable testID={'hold-preview-select-'+entry.evidenceId} accessibilityRole="button"
              disabled={busy} accessibilityState={{disabled:busy}} style={s.button}
              onPress={()=>selectPreview(entry.evidenceId)}>
              <Text style={s.buttonText}>HOLD talebi önizle</Text>
            </Pressable>
          </View>)}
          {preview?<View testID="hold-request-preview">
            <Text style={s.title}>İnceleme talebi önizlemesi</Text>
            <Text style={s.hint}>{'Mutabakat: '+preview.handoff.caseId}</Text>
            <Text style={s.hint}>{'Kanıt: '+preview.entry.evidenceId}</Text>
            <Text style={s.warning}>Bu işlem sadece önizlemeyi doğrular. Talep göndermez, ödeme yapmaz ve blokajı kaldırmaz.</Text>
            <Pressable testID="hold-preview-verify" accessibilityRole="button" disabled={busy||previewVerified}
              accessibilityState={{disabled:busy||previewVerified}} style={s.button} onPress={()=>{void verifyPreview();}}>
              <Text style={s.buttonText}>Seçimi yeniden doğrula</Text>
            </Pressable>
            <Pressable testID="hold-preview-cancel" accessibilityRole="button" disabled={busy}
              accessibilityState={{disabled:busy}} style={s.button}
              onPress={()=>{if(currentIntent()&&!pending.current){retireIntent();setPreview(null);setPreviewVerified(false);}}}>
              <Text style={s.buttonText}>Vazgeç</Text>
            </Pressable>
            {previewVerified?<Text testID="hold-preview-verified" accessibilityLiveRegion="polite" style={s.warning}>
              {holdSubmissionAvailable?'Önizleme doğrulandı. Üstteki inceleme talebi bölümünde ayrıca onay ver.':
                'Önizleme doğrulandı. Gönderim kapalı; bu doğrulama talep veya ödeme onayı değildir.'}
            </Text>:null}
          </View>:null}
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

