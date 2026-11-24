import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure,
  type FinancialReviewPage,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from './posSessionModel';

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string;
}>;

import {formatReportMinor} from './DaySalesReportPanel';

export function canReviewFinancialActions(session:PosSessionSnapshot,merchantId:string,storeId:string) {
  return sessionHasValidScope(session) && session.context.merchants.some(m=>
    m.id===merchantId && m.role==='OWNER' && m.stores.some(store=>store.id===storeId));
}

/** Explicit read-only review, no case resolution, payment, retry or persistence. */
export default function FinancialReviewPanel({
  palette, baseUrl, session, merchantId, storeId,
}: Props) {
  const [result, setResult] = useState<FinancialReviewPage | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const generation = useRef(0);
  const pending = useRef(false);
  const authorized = () => canReviewFinancialActions(session, merchantId, storeId);

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      generation.current++;
      pending.current = false;
      setResult(null);
      setBusy(false);
      setNotice('');
    });
    const invalidate = () => {generation.current++;};
    return () => {invalidate(); sub.remove();};
  }, []);
  useEffect(() => {
    generation.current++;
    pending.current = false;
    setResult(null);
    setBusy(false);
    setNotice('');
  }, [session.accessToken, session.accessTokenExpiresAt, session.user.id,
      session.context, merchantId, storeId, baseUrl]);

  // Device-clock expiry is display hygiene only. Server time/authority wins.
  useEffect(()=>{
    if(!result?.entries.length)return;
    const earliest=Math.min(...result.entries.map(e=>Date.parse(e.expiresAt)));
    const timer=setTimeout(()=>{
      generation.current++;
      pending.current=false;
      setResult(null);setBusy(false);setNotice('Talep süresi dolmuş olabilir. Listeyi yenile.');
    },Math.max(0,Math.min(300000,earliest-Date.now())));
    return ()=>clearTimeout(timer);
  },[result]);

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
    if (pending.current || !authorized() ||
        (page !== 0 && (!result?.hasNext || page !== result.page + 1))) return;
    const token = ++generation.current;
    pending.current = true;
    setResult(null);
    setBusy(true);
    setNotice('');
    try {
      const next = await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .financialReview({accessToken: session.accessToken, merchantId, storeId, page, limit: 20});
      if (token !== generation.current || !authorized()) return;
      if(next.entries.some(e=>Date.parse(e.expiresAt)<=Date.now())) {
        setNotice('Talep süresi dolmuş olabilir. Listeyi yenile.');return;
      }
      setResult(next);
      if (!next.entries.length) setNotice('Bu sayfada bekleyen talep yok.');
    } catch (error) {
      if (token !== generation.current) return;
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

  if (!authorized()) return null;
  return (
    <View testID="financial-review-panel" style={s.card}>
      <Text style={s.title}>Bekleyen iade ve iptal talepleri</Text>
      <Text style={s.hint}>
        Seçili mağaza · Yalnızca OWNER incelemesi. Önizleme güncel işlem uygunluğunu garanti etmez.
        Bu ekrandan onay, ret veya para hareketi yapılamaz.
      </Text>
      <Pressable testID="financial-review-load" accessibilityRole="button"
        disabled={busy} accessibilityState={{disabled: busy}}
        onPress={() => {void load(0);}} style={s.button}>
        <Text style={s.buttonText}>{busy ? 'Yükleniyor…' : 'Bekleyen talepleri listele'}</Text>
      </Pressable>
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
            </View>
          ))}
          {result.hasNext ? (
            <Pressable testID="financial-review-next" accessibilityRole="button"
              disabled={busy} accessibilityState={{disabled: busy}}
              onPress={() => {void load(result.page + 1);}} style={s.button}>
              <Text style={s.buttonText}>Sonraki kayıtlar</Text>
            </Pressable>
          ) : null}
        </>
      ) : null}
      {notice ? <Text testID="financial-review-notice" accessibilityLiveRegion="polite"
        style={s.warning}>{notice}</Text> : null}
    </View>
  );
}
