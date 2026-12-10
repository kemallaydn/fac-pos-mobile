import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure,
  type ReconciliationReason, type ReconciliationReviewPage,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from './posSessionModel';

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string;
}>;

type RequestIdentity=Readonly<{
  token:number; baseUrl:string; session:PosSessionSnapshot; accessToken:string;
  expiresAt:string; actorId:string; context:PosSessionSnapshot['context'];
  merchantId:string; storeId:string;
}>;

const reasonLabels: Record<ReconciliationReason, string> = {
  PAYMENT_UNCERTAIN: 'Tahsilat sonucu belirsiz',
  TMS_UNCERTAIN: 'Satış kaydı belirsiz',
  TMS_REJECTED: 'Satış kaydı reddedildi',
  LOCAL_ACK_LOST: 'Yerel onay kayıp',
  DEVICE_RECOVERY: 'Cihaz kurtarma gerekli',
  RECEIPT_UNCERTAIN: 'Fiş sonucu belirsiz',
  RECEIPT_REJECTED: 'Fiş işlemi reddedildi',
  SYNC_UNCERTAIN: 'Senkronizasyon belirsiz',
  SYNC_REJECTED: 'Senkronizasyon reddedildi',
};

export function canReviewStore(session: PosSessionSnapshot, merchantId: string, storeId: string) {
  return sessionHasValidScope(session) && session.context.merchants.some(m =>
    m.id === merchantId && (m.role === 'OWNER' || m.role === 'MANAGER' || m.role === 'AUDITOR') &&
    m.stores.some(store => store.id === storeId));
}

/** Explicit read-only review, no case resolution, payment, retry or persistence. */
export default function ReconciliationReviewPanel({
  palette, baseUrl, session, merchantId, storeId,
}: Props) {
  const [storedResult,setResult]=useState<Readonly<{request:RequestIdentity; page:ReconciliationReviewPage}>|null>(null);
  const [busy,setBusy]=useState(false);
  const [storedNotice,setNotice]=useState<Readonly<{request:RequestIdentity; text:string}>|null>(null);
  const [foreground,setForeground]=useState(AppState.currentState==='active');
  const foregroundRef=useRef(foreground);
  const generation=useRef(0);
  const [renderedGeneration,setRenderedGeneration]=useState(0);
  const pending=useRef(false);
  const live=useRef({baseUrl,session,merchantId,storeId});
  live.current={baseUrl,session,merchantId,storeId};
  const authorized=()=>canReviewStore(session,merchantId,storeId);
  const invalidate=useCallback(()=>{
    setRenderedGeneration(++generation.current);
    pending.current=false;
    setResult(null);setBusy(false);setNotice(null);
  },[]);

  useEffect(()=>{
    const sub=AppState.addEventListener('change',state=>{
      foregroundRef.current=state==='active';
      setForeground(foregroundRef.current);
      if(!foregroundRef.current)invalidate();
    });
    // Dispose the current request generation, not the generation at subscription time.
    const dispose=()=>{generation.current++;pending.current=false;};
    return ()=>{dispose();sub.remove();};
  },[invalidate]);
  useEffect(()=>{
    invalidate();
  },[invalidate,session,session.accessToken,session.accessTokenExpiresAt,session.user.id,
      session.context,merchantId,storeId,baseUrl]);

  function isCurrent(request:RequestIdentity):boolean {
    const now=live.current;
    return request.token===generation.current&&foregroundRef.current&&AppState.currentState==='active'&&
      now.baseUrl===request.baseUrl&&now.session===request.session&&now.session.accessToken===request.accessToken&&
      now.session.accessTokenExpiresAt===request.expiresAt&&now.session.user.id===request.actorId&&
      now.session.context===request.context&&now.merchantId===request.merchantId&&now.storeId===request.storeId&&
      canReviewStore(now.session,now.merchantId,now.storeId);
  }
  const renderedRequest:RequestIdentity={token:renderedGeneration,baseUrl,session,
    accessToken:session.accessToken,expiresAt:session.accessTokenExpiresAt,actorId:session.user.id,
    context:session.context,merchantId,storeId};
  const result=storedResult&&isCurrent(storedResult.request)?storedResult.page:null;
  const notice=storedNotice&&isCurrent(storedNotice.request)?storedNotice.text:'';
  const canRead=!busy&&foreground&&isCurrent(renderedRequest);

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
    // Recheck at dispatch, even if the native callback outlives its render.
    if (!canRead || pending.current || !isCurrent(renderedRequest) ||
        (page !== 0 && (!result?.hasNext || page !== result.page + 1))) return;
    const token=++generation.current;
    const request:RequestIdentity={...renderedRequest,token};
    setRenderedGeneration(token);
    pending.current = true;
    setResult(null);
    setBusy(true);
    setNotice(null);
    try {
      const next = await createPosApiClient({baseUrl: request.baseUrl.trim(), timeoutMs: 8000})
        .reconciliationReview({accessToken: request.accessToken, merchantId:request.merchantId,
          storeId:request.storeId, page, limit:20});
      if (!isCurrent(request)) return;
      setResult({request,page:next});
      if (!next.entries.length) setNotice({request,text:'Bu sayfada açık mutabakat kaydı yok.'});
    } catch (error) {
      if (!isCurrent(request)) return;
      setNotice({request,text:error instanceof PosApiFailure && error.kind === 'FORBIDDEN'
        ? 'Mutabakat inceleme kapalı veya mağaza yetkin yok.'
        : error instanceof PosApiFailure && error.kind === 'UNAUTHORIZED'
          ? 'Oturum doğrulanamadı. Tekrar giriş yap.'
          : 'Mutabakat kayıtları doğrulanamadı. İlk sayfayı yeniden aç.'});
    } finally {
      if (token === generation.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  if (!authorized()) return null;
  return (
    <View testID="reconciliation-review-panel" style={s.card}>
      <Text style={s.title}>Açık mutabakat kayıtları</Text>
      <Text style={s.hint}>
        Seçili mağaza · Yalnızca inceleme. Kayıt nedeni ödeme sonucu değildir.
        Bu ekrandan tahsilat, iade, yeniden gönderim veya kayıt kapatma yapılamaz.
      </Text>
      <Pressable testID="reconciliation-review-load" accessibilityRole="button"
        disabled={!canRead} accessibilityState={{disabled: !canRead}}
        onPress={() => {void load(0);}} style={s.button}>
        <Text style={s.buttonText}>{busy ? 'Yükleniyor…' : 'Açık kayıtları listele'}</Text>
      </Pressable>
      {result ? (
        <>
          <Text style={s.hint}>{'Sayfa ' + (result.page + 1) + ' · ' + result.entries.length + ' kayıt'}</Text>
          {result.entries.map(entry => (
            <View key={entry.caseId} testID={'reconciliation-case-' + entry.caseId} style={s.row}>
              <Text style={s.buttonText}>{reasonLabels[entry.reason]}</Text>
              <Text style={s.hint}>{'AÇIK · ' + new Date(entry.openedAt).toLocaleString('tr-TR')}</Text>
              <Text style={s.hint}>{'Kayıt: ' + entry.caseId}</Text>
            </View>
          ))}
          {result.hasNext ? (
            <Pressable testID="reconciliation-review-next" accessibilityRole="button"
              disabled={!canRead} accessibilityState={{disabled: !canRead}}
              onPress={() => {void load(result.page + 1);}} style={s.button}>
              <Text style={s.buttonText}>Sonraki kayıtlar</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
      {notice ? <Text testID="reconciliation-review-notice" accessibilityLiveRegion="polite"
        style={s.warning}>{notice}</Text> : null}
    </View>
  );
}
