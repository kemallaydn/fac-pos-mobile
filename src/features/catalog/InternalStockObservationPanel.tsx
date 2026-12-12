import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalUnverifiedStockObservation,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';
import InternalStockObservationComparisonPanel from './InternalStockObservationComparisonPanel';

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string;
}>;
type Scope = Readonly<{
  bearer: string; expiresAt: string; userId: string;
  merchantId: string; storeId: string; role: string; baseUrl: string;
  context: PosSessionSnapshot['context']; session: PosSessionSnapshot;
}>;
type State = Readonly<{
  scope: Scope; loaded: boolean; page: number; hasNext: boolean;
  observations: readonly InternalUnverifiedStockObservation[];
}>;
const empty = (scope: Scope): State => ({
  scope, loaded: false, page: 0, hasNext: false, observations: [],
});

/** Onaysız mağaza sayım gözlemi, asla mevcut/rezerv/satılabilir stok değil. */
export default function InternalStockObservationPanel({
  palette, baseUrl, session, merchantId, storeId,
}: Props) {
  const role = session.context.merchants.find(m => m.id === merchantId)?.role ?? 'UNKNOWN';
  const next: Scope = {
    bearer: session.accessToken, expiresAt: session.accessTokenExpiresAt,
    userId: session.user.id, merchantId, storeId, role, baseUrl,
    context: session.context, session,
  };
  const scopeRef = useRef<Scope>(next);
  const prev = scopeRef.current;
  if (prev.bearer !== next.bearer || prev.expiresAt !== next.expiresAt ||
      prev.userId !== next.userId || prev.merchantId !== next.merchantId ||
      prev.storeId !== next.storeId || prev.role !== next.role ||
      prev.baseUrl !== next.baseUrl || prev.context !== next.context ||
      prev.session !== next.session) {
    scopeRef.current = next;
  }
  const bound = scopeRef.current;
  const [snapshot, setSnapshot] = useState<State>(() => empty(bound));
  const [notice, setNotice] = useState<Readonly<{scope: Scope; text: string}> | null>(null);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const renderedGeneration = generation.current;
  const pending = useRef(false);
  const allowed = () => {
    const merchant = session.context.merchants.find(m => m.id === merchantId);
    return sessionHasValidScope(session) &&
      (merchant?.role === 'OWNER' || merchant?.role === 'MANAGER') &&
      merchant.stores.some(store => store.id === storeId);
  };
  const isCurrent = () => AppState.currentState === 'active' &&
    scopeRef.current === bound && allowed() &&
    session.accessToken === bound.bearer &&
    session.accessTokenExpiresAt === bound.expiresAt &&
    session.user.id === bound.userId &&
    session.context.merchants.find(m => m.id === merchantId)?.role === bound.role;
  function clear() {
    generation.current++;
    pending.current = false;
    setSnapshot(empty(scopeRef.current));
    setNotice(null);
    setBusy(false);
  }
  useEffect(() => {
    clear();
  }, [session, session.accessToken, session.accessTokenExpiresAt, session.context,
    session.user.id, merchantId, storeId, baseUrl, role]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      scopeRef.current = {...scopeRef.current};
      clear();
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => () => {
    scopeRef.current = {...scopeRef.current};
    generation.current++;
  }, []);

  if (!allowed()) return null;
  const view = snapshot.scope === bound ? snapshot : empty(bound);
  const message = notice?.scope === bound ? notice.text : '';
  const hasNext = view.loaded && view.hasNext && view.page < 1000;
  const styles = StyleSheet.create({
    panel: {backgroundColor: palette.surface, borderColor: palette.border,
      borderWidth: 1, borderRadius: 12, padding: space.md, marginTop: space.lg},
    title: {fontSize: 17, fontWeight: '800', color: palette.ink},
    hint: {fontSize: 14, color: palette.muted, lineHeight: 21, marginTop: space.sm},
    item: {borderTopWidth: 1, borderTopColor: palette.border,
      paddingVertical: space.sm, marginTop: space.md},
    itemTitle: {fontSize: 15, fontWeight: '700', color: palette.ink},
    button: {backgroundColor: palette.surfaceAlt, borderColor: palette.border,
      borderWidth: 1, borderRadius: 10, minHeight: layoutTokens.minTouchTarget,
      alignItems: 'center', justifyContent: 'center',
      marginTop: space.md, paddingHorizontal: space.md},
    buttonText: {color: palette.ink, fontSize: 15, fontWeight: '800'},
    disabled: {opacity: 0.45},
    notice: {color: palette.caution, lineHeight: 21, marginTop: space.md},
  });
  function feedback(error: unknown): string {
    if (!(error instanceof PosApiFailure)) return 'Sayım gözlemleri alınamadı.';
    if (error.kind === 'UNAUTHORIZED') return 'Oturum sona erdi. Yeniden giriş yap.';
    if (error.kind === 'FORBIDDEN') return 'Bu mağazanın sayım gözlemlerine yetkin yok.';
    if (error.kind === 'HTTP_ERROR' && error.status === 404) {
      return 'Sayım gözlem geçmişi bu sunucuda kapalı.';
    }
    if (error.kind === 'INVALID_RESPONSE') return 'Sunucudaki sayım geçmişi doğrulanamadı.';
    if (error.kind === 'NETWORK_UNAVAILABLE' || error.kind === 'TIMEOUT') {
      return 'Bağlantı yok. Sayım gözlemlerini manuel yenile.';
    }
    return 'Sayım gözlem geçmişi alınamadı.';
  }

  async function load(more: boolean) {
    // A native callback may arrive after its request or another page has completed.
    if (!isCurrent() || busy || pending.current ||
        renderedGeneration !== generation.current || (more && !hasNext)) return;
    const requestedPage = more ? view.page + 1 : 0;
    const epoch = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    if (!more) setSnapshot(empty(bound));
    try {
      const result = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).listInternalStockObservations({
        accessToken: bound.bearer, merchantId, storeId,
        page: requestedPage, limit: 20,
      });
      if (epoch !== generation.current || !isCurrent()) return;
      const prior = more ? view.observations : [];
      const ids = new Set(prior.map(item => item.id.toLowerCase()));
      for (const item of result.observations) {
        if (item.status !== 'PROPOSED_UNVERIFIED' ||
            item.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
            item.storeId.toLowerCase() !== storeId.toLowerCase() ||
            ids.has(item.id.toLowerCase())) {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        ids.add(item.id.toLowerCase());
      }
      setSnapshot({scope: bound, loaded: true, page: requestedPage,
        hasNext: result.hasNext, observations: [...prior, ...result.observations]});
    } catch (error) {
      if (epoch !== generation.current || !isCurrent()) return;
      // Historical count read failures never substitute cache or computed stock.
      setSnapshot(empty(bound));
      setNotice({scope: bound, text: feedback(error)});
    } finally {
      if (epoch === generation.current && isCurrent()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <View testID="internal-stock-observations-panel" style={styles.panel}>
      <Text style={styles.title}>Sayım gözlem geçmişi (ONAYSIZ)</Text>
      <Text style={styles.hint}>
        Her satır ayrı bir geçmiş gözlemdir. Bunlar mevcut stok, satılabilir
        miktar, onaylı ölçü birimi veya rezervasyon değildir.
      </Text>
      <Pressable testID="internal-stock-observations-refresh"
        accessibilityRole="button" accessibilityLabel="Onaysız sayım gözlemlerini görüntüle"
        accessibilityState={{disabled: busy}} disabled={busy}
        style={[styles.button, busy && styles.disabled]}
        onPress={() => {void load(false);}}>
        <Text style={styles.buttonText}>{busy ? 'Yükleniyor…' : 'Gözlemleri görüntüle / yenile'}</Text>
      </Pressable>
      {view.loaded && view.observations.length === 0 ? (
        <Text testID="internal-stock-observations-empty" style={styles.hint}>
          Bu mağazada onaysız sayım gözlemi bulunamadı.
        </Text>
      ) : null}
      {view.observations.map(item => (
        <View key={item.id} style={styles.item}
          testID={'internal-stock-observation-item-' + item.id}>
          <Text style={styles.itemTitle}>ONAYSIZ · {item.id}</Text>
          <Text style={styles.hint}>Ürün kimliği: {item.productId}</Text>
          <Text style={styles.hint}>Onaysız birim önerisi: {item.unitProposalId}</Text>
          <Text style={styles.hint}>
            Gözlenen atom miktarı: {String(item.quantityAtoms)} (STOK BAKİYESİ DEĞİL)
          </Text>
        </View>
      ))}
      {view.loaded && view.observations.length >= 2 ? (
        <InternalStockObservationComparisonPanel
          palette={palette} baseUrl={baseUrl} session={session}
          merchantId={merchantId} storeId={storeId}
          observations={view.observations}/>
      ) : null}
      {hasNext ? (
        <Pressable testID="internal-stock-observations-more"
          accessibilityRole="button" accessibilityLabel="Sonraki sayım gözlemi sayfası"
          accessibilityState={{disabled: busy}} disabled={busy}
          style={[styles.button, busy && styles.disabled]}
          onPress={() => {void load(true);}}>
          <Text style={styles.buttonText}>Daha fazla geçmiş gözlem</Text>
        </Pressable>
      ) : null}
      {message ? (
        <Text testID="internal-stock-observations-notice"
          accessibilityLiveRegion="polite" style={styles.notice}>{message}</Text>
      ) : null}
    </View>
  );
}
