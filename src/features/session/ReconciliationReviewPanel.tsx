import React, {useEffect, useRef, useState} from 'react';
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
  const [result, setResult] = useState<ReconciliationReviewPage | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const generation = useRef(0);
  const pending = useRef(false);
  const authorized = () => canReviewStore(session, merchantId, storeId);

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
        .reconciliationReview({accessToken: session.accessToken, merchantId, storeId, page, limit: 20});
      if (token !== generation.current || !authorized()) return;
      setResult(next);
      if (!next.entries.length) setNotice('Bu sayfada açık mutabakat kaydı yok.');
    } catch (error) {
      if (token !== generation.current) return;
      setNotice(error instanceof PosApiFailure && error.kind === 'FORBIDDEN'
        ? 'Mutabakat inceleme kapalı veya mağaza yetkin yok.'
        : error instanceof PosApiFailure && error.kind === 'UNAUTHORIZED'
          ? 'Oturum doğrulanamadı. Tekrar giriş yap.'
          : 'Mutabakat kayıtları doğrulanamadı. İlk sayfayı yeniden aç.');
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
        disabled={busy} accessibilityState={{disabled: busy}}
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
              disabled={busy} accessibilityState={{disabled: busy}}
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
