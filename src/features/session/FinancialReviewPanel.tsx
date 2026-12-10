import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure,
  type FinancialReviewPage, type FinancialReviewEntry, type FinancialReviewDetail,
  type FinancialHistoryPage, type FinancialDecisionState,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from './posSessionModel';
import {decisionRecovery} from '../../infrastructure/sqlite/FinancialDecisionRecovery';

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string;
}>;

import {formatReportMinor} from './DaySalesReportPanel';

type ViewIdentity=Readonly<{
  baseUrl:string; session:PosSessionSnapshot; accessToken:string; expiresAt:string;
  actorId:string; context:PosSessionSnapshot['context']; merchantId:string; storeId:string;
  scopeKey:string; recoveryRefresh:number;
}>;

export function canReviewFinancialActions(session:PosSessionSnapshot,merchantId:string,storeId:string) {
  return sessionHasValidScope(session) && session.context.merchants.some(m=>
    m.id===merchantId && m.role==='OWNER' && m.stores.some(store=>store.id===storeId));
}

/** Explicit archived detail and negative decision only; no approval/payment/retry. */
export default function FinancialReviewPanel({
  palette, baseUrl, session, merchantId, storeId,
}: Props) {
  const [result, setResult] = useState<FinancialReviewPage | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [detail,setDetail]=useState<FinancialReviewDetail|null>(null);
  const [confirmReject,setConfirmReject]=useState(false);
  const [uncertainRequest,setUncertainRequest]=useState<string|null>(null);
  const [history,setHistory]=useState<FinancialHistoryPage|null>(null);
  const [verifiedHistory,setVerifiedHistory]=useState<{requestId:string;state:FinancialDecisionState}|null>(null);
  const [readyScope,setReadyScope]=useState<string|null>(null);
  const [recoveryRefresh,setRecoveryRefresh]=useState(0);
  const recoveryScope={baseUrl:baseUrl.trim(),actorId:session.user.id,merchantId,storeId};
  const scopeKey=JSON.stringify([recoveryScope.baseUrl,session.user.id,merchantId,storeId]);
  const recoveryReady=readyScope===scopeKey;
  const generation=useRef(0);
  const [renderedGeneration,setRenderedGeneration]=useState(0);
  const pending=useRef(false);
  const [foreground,setForeground]=useState(AppState.currentState==='active');
  // Capture the individual identity values as well as the session object.
  const {accessToken,accessTokenExpiresAt:expiresAt,context}=session;
  const actorId=session.user.id;
  const viewIdentity=useMemo<ViewIdentity>(()=>({baseUrl,session,
    accessToken,expiresAt,actorId,context,merchantId,storeId,scopeKey,recoveryRefresh,
  }),[baseUrl,session,accessToken,expiresAt,actorId,context,merchantId,storeId,scopeKey,recoveryRefresh]);
  const liveIdentity=useRef<ViewIdentity|null>(viewIdentity);
  liveIdentity.current=viewIdentity;
  const [shownIdentity,setShownIdentity]=useState<ViewIdentity|null>(null);
  const authorized=()=>canReviewFinancialActions(session,merchantId,storeId);
  const advance=useCallback(()=>{
    const token=++generation.current;
    setRenderedGeneration(token);
    return token;
  },[]);

  function isCurrent(token:number) {
    return token===generation.current&&liveIdentity.current===viewIdentity&&
      AppState.currentState==='active'&&authorized();
  }
  const visible=shownIdentity===viewIdentity&&foreground&&AppState.currentState==='active';
  const canAct=visible&&!busy&&isCurrent(renderedGeneration);
  const canBrowse=canAct&&!uncertainRequest;
  const canReject=canBrowse&&recoveryReady;
  // A native prepare/observe can finish after a same-scope session refresh.
  // Re-read the durable journal, never repeat a POST or apply its old UI.
  function refreshRecoveryAfterStaleWrite() {
    if(liveIdentity.current?.scopeKey===scopeKey&&AppState.currentState==='active')
      setRecoveryRefresh(value=>value+1);
  }

  useEffect(() => {
    const scope={baseUrl:viewIdentity.baseUrl.trim(),actorId:viewIdentity.actorId,
      merchantId:viewIdentity.merchantId,storeId:viewIdentity.storeId};
    const key=viewIdentity.scopeKey;
    liveIdentity.current=viewIdentity;
    function invalidate() {
      advance();
      pending.current=false;
      setShownIdentity(viewIdentity);
      setReadyScope(null);setResult(null);setDetail(null);setConfirmReject(false);
      setBusy(false);setNotice('');setUncertainRequest(null);setHistory(null);setVerifiedHistory(null);
    }
    async function restore() {
      invalidate();
      if(!canReviewFinancialActions(viewIdentity.session,scope.merchantId,scope.storeId))return;
      const token=advance();
      pending.current=true;setBusy(true);
      try {
        const requestId=await decisionRecovery.pending(scope);
        if(token!==generation.current||liveIdentity.current!==viewIdentity)return;
        setUncertainRequest(requestId);setReadyScope(key);
        if(requestId)setNotice('Cihazda bekleyen karar kaydı var. Yalnızca sunucu durumunu sorgula.');
      } catch {
        if(token===generation.current)setNotice('Yerel kurtarma kaydı okunamadı. Ret işlemi kapalı.');
      } finally {
        if(token===generation.current){pending.current=false;setBusy(false);}
      }
    }
    setForeground(AppState.currentState==='active');
    if(AppState.currentState===null || AppState.currentState==='active' || AppState.currentState==='unknown') {
      void restore();
    } else {
      invalidate();
    }
    const sub=AppState.addEventListener('change',state=>{
      setForeground(state==='active');
      if(state==='active'){void restore();}else{invalidate();}
    });
    const invalidateRequests=()=>{
      generation.current++;pending.current=false;
      if(liveIdentity.current===viewIdentity)liveIdentity.current=null;
    };
    return ()=>{invalidateRequests();sub.remove();};
  },[viewIdentity,advance]);

  // Device-clock expiry is display hygiene only. Server time/authority wins.
  useEffect(()=>{
    if(!result?.entries.length)return;
    const earliest=Math.min(...result.entries.map(e=>Date.parse(e.expiresAt)));
    const timer=setTimeout(()=>{
      if(liveIdentity.current!==viewIdentity)return;
      advance();
      pending.current=false;
      setResult(null);setDetail(null);setConfirmReject(false);setBusy(false);setNotice('Talep süresi dolmuş olabilir. Listeyi yenile.');
    },Math.max(0,Math.min(300000,earliest-Date.now())));
    return ()=>clearTimeout(timer);
  },[result,viewIdentity,advance]);

  const s = StyleSheet.create({
    card: {backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1,
      borderRadius: 16, padding: space.lg, marginTop: space.lg},
    title: {color: palette.ink, fontSize: 18, fontWeight: '800'},
    hint: {color: palette.muted, fontSize: 14, lineHeight: 21, marginTop: space.sm},
    row: {borderTopWidth: 1, borderTopColor: palette.border, paddingVertical: space.md},
    button: {minHeight: layoutTokens.minTouchTarget, borderWidth: 1, borderColor: palette.border,
      backgroundColor: palette.surfaceAlt, justifyContent: 'center', borderRadius: 10,
      paddingHorizontal: space.md, marginTop: space.md},
    buttonText: {color: palette.ink, fontWeight: '700'},
    warning: {color: palette.caution, marginTop: space.sm, lineHeight: 21},
  });

  async function load(page: number) {
    if(!canBrowse||pending.current||!isCurrent(renderedGeneration)||
        (page!==0&&(!result?.hasNext||page!==result.page+1)))return;
    const token=advance();
    pending.current = true;
    setHistory(null);setVerifiedHistory(null);
    setResult(null);setDetail(null);setConfirmReject(false);
    setBusy(true);
    setNotice('');
    try {
      const next = await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .financialReview({accessToken: session.accessToken, merchantId, storeId, page, limit: 20});
      if(!isCurrent(token))return;
      if(next.entries.some(e=>Date.parse(e.expiresAt)<=Date.now())) {
        setNotice('Talep süresi dolmuş olabilir. Listeyi yenile.');return;
      }
      setResult(next);
      if (!next.entries.length) setNotice('Bu sayfada bekleyen talep yok.');
    } catch (error) {
      if(!isCurrent(token))return;
      setNotice(error instanceof PosApiFailure && error.kind === 'FORBIDDEN'
        ? 'Finansal inceleme kapalı veya mağaza yetkin yok.'
        : error instanceof PosApiFailure && error.kind === 'UNAUTHORIZED'
          ? 'Oturum doğrulanamadı. Tekrar giriş yap.'
          : 'Talepler doğrulanamadı. İlk sayfayı yeniden aç.');
    } finally {
      if (token === generation.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  async function openDetail(entry:FinancialReviewEntry) {
    if(!canBrowse||pending.current||!isCurrent(renderedGeneration)||
        Date.parse(entry.expiresAt)<=Date.now()||!result?.entries.includes(entry))return;
    const token=advance();
    pending.current=true;setBusy(true);setDetail(null);setConfirmReject(false);setNotice('');
    try {
      const next=await createPosApiClient({baseUrl:baseUrl.trim(),timeoutMs:8000})
        .financialDetail({accessToken:session.accessToken,merchantId,storeId,requestId:entry.requestId});
      if(!isCurrent(token))return;
      // Every immutable preview field must match the explicitly selected row.
      if((Object.keys(entry) as (keyof FinancialReviewEntry)[]).some(key=>entry[key]!==next.preview[key]) ||
          Date.parse(next.preview.expiresAt)<=Date.now())throw new PosApiFailure('INVALID_RESPONSE');
      setDetail(next);
    } catch {
      if(isCurrent(token)) {
        setResult(null);setDetail(null);setConfirmReject(false);
        setNotice('Talep detayı doğrulanamadı. Listeyi yeniden aç.');
      }
    } finally {
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  async function rejectSelected() {
    if(!canReject||pending.current||!isCurrent(renderedGeneration)||!confirmReject||!detail||
        Date.parse(detail.preview.expiresAt)<=Date.now())return;
    const requestId=detail.preview.requestId;
    const token=advance();
    pending.current=true;setBusy(true);setNotice('');
    // Remove actionable data before sending the decision. Never retry automatically.
    setResult(null);setDetail(null);setConfirmReject(false);
    let prepared=false;
    try {
      await decisionRecovery.prepare(recoveryScope,requestId);
      prepared=true;
      if(!isCurrent(token)){
        refreshRecoveryAfterStaleWrite();
        return;
      }
      setUncertainRequest(requestId);
      if(Date.parse(detail.preview.expiresAt)<=Date.now()) {
        setNotice('Talebin süresi dolmuş olabilir. Ret gönderilmedi; kayıtlı durumu sorgula.');
        return;
      }
      await createPosApiClient({baseUrl:baseUrl.trim(),timeoutMs:8000})
        .rejectFinancialAction({accessToken:session.accessToken,merchantId,storeId,requestId});
      if(isCurrent(token))setNotice('Talep reddedildi. Yerel kaydı tamamlamak için sunucu kararını doğrula.');
    } catch {
      if(isCurrent(token)) {
        if(!prepared) {
          setReadyScope(null);
          setNotice('Yerel kayıt doğrulanamadı. Ret gönderilmedi; kurtarma kaydını yeniden oku.');
        } else {
          setNotice('Ret sonucu doğrulanamadı. Yeniden göndermeden kayıtlı durumu sorgula.');
        }
      }else{
        refreshRecoveryAfterStaleWrite();
      }
    } finally {
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  async function checkDecision() {
    if(!canAct||pending.current||!isCurrent(renderedGeneration)||!recoveryReady||!uncertainRequest)return;
    const requestId=uncertainRequest;
    const token=advance();
    pending.current=true;setBusy(true);setNotice('');
    try {
      const status=await createPosApiClient({baseUrl:baseUrl.trim(),timeoutMs:8000})
        .financialDecisionStatus({accessToken:session.accessToken,merchantId,storeId,requestId});
      if(!isCurrent(token))return;
      switch(status.state) {
        case 'PENDING':
          setNotice('Talep hâlâ bekliyor. Ret tamamlanmış sayılmaz; tekrar gönderme.');
          return;
        case 'EXPIRED':
          setNotice('Talep süresi dolmuş. Ret kararı doğrulanmadı.');
          break;
        case 'APPROVED':
          setNotice('Dahili onay kaydı var. Bu, iade veya ödeme tamamlandı anlamına gelmez.');
          break;
        case 'REJECTED':
          setNotice('Sunucu ret kararını doğruladı.');
          break;
      }
      await decisionRecovery.observe(recoveryScope,requestId,status.state);
      if(!isCurrent(token)){
        refreshRecoveryAfterStaleWrite();
        return;
      }
      setUncertainRequest(null);
    } catch {
      if(isCurrent(token))setNotice('Karar durumu doğrulanamadı. Yalnızca durum sorgusunu tekrarla.');
    } finally {
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  const stateLabel=(state:FinancialDecisionState)=>({
    PENDING:'Karar bekliyor',EXPIRED:'Süresi doldu',APPROVED:'Dahili onay',REJECTED:'Reddedildi',
  })[state];

  async function loadHistory(page:number) {
    if(!canBrowse||pending.current||!isCurrent(renderedGeneration)||
        (page!==0&&(!history?.hasNext||page!==history.page+1)))return;
    const token=advance();
    pending.current=true;setBusy(true);setNotice('');
    setResult(null);setDetail(null);setConfirmReject(false);setHistory(null);setVerifiedHistory(null);
    try {
      const next=await createPosApiClient({baseUrl:baseUrl.trim(),timeoutMs:8000})
        .financialHistory({accessToken:session.accessToken,merchantId,storeId,page,limit:20});
      if(!isCurrent(token))return;
      setHistory(next);
      if(!next.entries.length)setNotice('Bu sayfada geçmiş talep bulunamadı.');
    } catch {
      if(isCurrent(token))setNotice('Karar geçmişi doğrulanamadı. İlk sayfayı yeniden aç.');
    } finally {
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  async function verifyHistory(requestId:string) {
    if(!canBrowse||pending.current||!isCurrent(renderedGeneration)||
        !history?.entries.some(e=>e.requestId===requestId))return;
    const token=advance();
    pending.current=true;setBusy(true);setNotice('');setVerifiedHistory(null);
    try {
      const status=await createPosApiClient({baseUrl:baseUrl.trim(),timeoutMs:8000})
        .financialDecisionStatus({accessToken:session.accessToken,merchantId,storeId,requestId});
      if(!isCurrent(token))return;
      setVerifiedHistory({requestId:status.requestId,state:status.state});
    } catch {
      if(isCurrent(token))setNotice('Seçilen talebin güncel kararı doğrulanamadı.');
    } finally {
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }

  function prepareReject() {
    if(!canReject||pending.current||!isCurrent(renderedGeneration)||confirmReject||!detail||
        Date.parse(detail.preview.expiresAt)<=Date.now())return;
    advance();setConfirmReject(true);
  }

  function cancelReject() {
    if(!canAct||pending.current||!isCurrent(renderedGeneration)||!confirmReject)return;
    advance();setConfirmReject(false);
  }

  function reloadRecovery() {
    if(!canAct||pending.current||!isCurrent(renderedGeneration)||recoveryReady)return;
    advance();setRecoveryRefresh(value=>value+1);
  }

  if(!authorized()||!visible)return null;
  return (
    <View testID="financial-review-panel" style={s.card}>
      <Text style={s.title}>Bekleyen iade ve iptal talepleri</Text>
      <Text style={s.hint}>
        Seçili mağaza · Yalnızca OWNER incelemesi. Önizleme güncel işlem uygunluğunu garanti etmez.
        Detayı inceleyip talebi reddedebilirsin. Onay veya para hareketi yapılamaz.
      </Text>
      <Pressable testID="financial-review-load" accessibilityRole="button"
        disabled={!canBrowse} accessibilityState={{disabled:!canBrowse}}
        onPress={() => {void load(0);}} style={s.button}>
        <Text style={s.buttonText}>{busy ? 'Yükleniyor…' : 'Bekleyen talepleri listele'}</Text>
      </Pressable>
      <Pressable testID="financial-history-load" accessibilityRole="button"
        disabled={!canBrowse} accessibilityState={{disabled:!canBrowse}}
        onPress={()=>{void loadHistory(0);}} style={s.button}>
        <Text style={s.buttonText}>Finansal karar geçmişini aç</Text>
      </Pressable>
      {history ? (
        <View testID="financial-history-result" style={s.row}>
          <Text style={s.title}>Karar geçmişi</Text>
          <Text style={s.hint}>Yerel karar kayıtları. Ödeme veya iade sonucu değildir. Yeni kayıtlarla sayfalar değişebilir.</Text>
          <Text style={s.hint}>{'Sayfa '+(history.page+1)}</Text>
          {history.entries.map(entry=>(
            <View key={entry.requestId} style={s.row}>
              <Text style={s.buttonText}>{entry.kind==='ITEM_REFUND'?'Ürün iadesi':'Ödemesiz satış iptali'}</Text>
              <Text style={s.hint}>{stateLabel(entry.state)+' · '+new Date(entry.requestedAt).toLocaleString('tr-TR')}</Text>
              <Text style={s.hint}>{entry.requestId}</Text>
              <Pressable testID={'financial-history-verify-'+entry.requestId} accessibilityRole="button"
                disabled={!canBrowse} accessibilityState={{disabled:!canBrowse}}
                onPress={()=>{void verifyHistory(entry.requestId);}} style={s.button}>
                <Text style={s.buttonText}>Kararı doğrula</Text>
              </Pressable>
            </View>
          ))}
          {verifiedHistory ? (
            <Text testID="financial-history-verified" style={s.warning}>
              {'Doğrulanan talep: '+verifiedHistory.requestId+' · '+stateLabel(verifiedHistory.state)+'. Ödeme/iade kanıtı değildir.'}
            </Text>
          ) : null}
          {history.hasNext ? (
            <Pressable testID="financial-history-next" accessibilityRole="button"
              disabled={!canBrowse} accessibilityState={{disabled:!canBrowse}}
              onPress={()=>{void loadHistory(history.page+1);}} style={s.button}>
              <Text style={s.buttonText}>Önceki kayıtlar</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {!recoveryReady ? (
        <Pressable testID="financial-recovery-reload" accessibilityRole="button"
          disabled={!canAct} accessibilityState={{disabled:!canAct}}
          onPress={reloadRecovery} style={s.button}>
          <Text style={s.buttonText}>Yerel kurtarma kaydını yeniden oku (ret kapalı)</Text>
        </Pressable>
      ) : null}
      {uncertainRequest ? (
        <View testID="financial-status-recovery" style={s.row}>
          <Text style={s.hint}>{'Sonucu belirsiz talep: '+uncertainRequest}</Text>
          <Pressable testID="financial-status-check" accessibilityRole="button"
            disabled={!canAct||!recoveryReady} accessibilityState={{disabled:!canAct||!recoveryReady}}
            onPress={()=>{void checkDecision();}} style={s.button}>
            <Text style={s.buttonText}>Kayıtlı karar durumunu sorgula</Text>
          </Pressable>
        </View>
      ) : null}
      {result ? (
        <>
          <Text style={s.hint}>{'Sayfa ' + (result.page + 1) + ' · ' + result.entries.length + ' kayıt'}</Text>
          {result.entries.map(entry => (
            <View key={entry.requestId} testID={'financial-request-'+entry.requestId} style={s.row}>
              <Text style={s.buttonText}>{entry.kind==='ITEM_REFUND'?'Ürün iadesi':'Ödemesiz satış iptali'}</Text>
              <Text style={s.buttonText} testID="financial-review-amount">
                {'Talep tutarı: '+formatReportMinor(entry.requestedAmountMinor,entry.minorDigits)+' '+entry.currency}
              </Text>
              <Text style={s.hint}>{'Satır: '+entry.lineCount+' · Adet: '+entry.quantity}</Text>
              <Text style={s.hint}>{'Talep zamanı: '+new Date(entry.requestedAt).toLocaleString('tr-TR')}</Text>
              <Text style={s.warning}>{'Son onay zamanı: '+new Date(entry.expiresAt).toLocaleString('tr-TR')}</Text>
              <Text style={s.hint}>{'Talep: '+entry.requestId}</Text>
              <Pressable testID={'financial-detail-'+entry.requestId} accessibilityRole="button"
                disabled={!canBrowse} accessibilityState={{disabled:!canBrowse}}
                onPress={()=>{void openDetail(entry);}} style={s.button}>
                <Text style={s.buttonText}>Talep detayını incele</Text>
              </Pressable>
            </View>
          ))}
          {result.hasNext ? (
            <Pressable testID="financial-review-next" accessibilityRole="button"
              disabled={!canBrowse} accessibilityState={{disabled:!canBrowse}}
              onPress={() => {void load(result.page + 1);}} style={s.button}>
              <Text style={s.buttonText}>Sonraki kayıtlar</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
      {detail ? (
        <View testID="financial-detail-result" style={s.row}>
          <Text style={s.title}>Talep detayı</Text>
          <Text style={s.hint}>{'Talep: '+detail.preview.requestId}</Text>
          <Text style={s.buttonText}>{'Talep tutarı: '+formatReportMinor(detail.preview.requestedAmountMinor,detail.preview.minorDigits)+' '+detail.preview.currency}</Text>
          <Text style={s.hint}>Arşivlenmiş satış bilgisi; güncel iade uygunluğu değildir.</Text>
          {detail.lines.map(line=>(
            <View key={line.lineIndex} style={s.row}>
              <Text style={s.buttonText}>{line.stockCode+' · '+line.barcode}</Text>
              <Text style={s.hint}>{'Satılan: '+line.soldQuantity+' · Talep edilen: '+line.requestedQuantity}</Text>
            </View>
          ))}
          {confirmReject ? (
            <>
              <Text style={s.warning}>Bu talep kalıcı olarak reddedilecek. Para veya stok hareketi yapılmaz.</Text>
              <Pressable testID="financial-reject-confirm" accessibilityRole="button"
                disabled={!canReject} accessibilityState={{disabled:!canReject}}
                style={s.button} onPress={()=>{void rejectSelected();}}>
                <Text style={s.buttonText}>Ret kararını kesinleştir</Text>
              </Pressable>
              <Pressable testID="financial-reject-cancel" accessibilityRole="button"
                disabled={!canBrowse} accessibilityState={{disabled:!canBrowse}}
                style={s.button} onPress={cancelReject}>
                <Text style={s.buttonText}>Vazgeç</Text>
              </Pressable>
            </>
          ) : (
            <Pressable testID="financial-reject-prepare" accessibilityRole="button"
              disabled={!canReject} accessibilityState={{disabled:!canReject}}
              style={s.button} onPress={prepareReject}>
              <Text style={s.buttonText}>Talebi reddet</Text>
            </Pressable>
          )}
        </View>
      ) : null}
      {notice ? <Text testID="financial-review-notice" accessibilityLiveRegion="polite"
        style={s.warning}>{notice}</Text> : null}
    </View>
  );
}
