import React, {useEffect, useMemo, useRef, useState} from 'react';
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
type Filter = Readonly<{productId: string; unitProposalId: string}>;
type State = Readonly<{
  scope: Scope; loaded: boolean; page: number; hasNext: boolean;
  observations: readonly InternalUnverifiedStockObservation[];
  filter: Filter | null;
  serverFilter: Filter | null;
}>;
const empty = (scope: Scope): State => ({
  scope, loaded: false, page: 0, hasNext: false, observations: [], filter: null,
  serverFilter: null,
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
  const [notice, setNotice] = useState<Readonly<{
    scope: Scope; text: string; retryFilter: Filter | null;
  }> | null>(null);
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

  const view = useMemo(() => snapshot.scope === bound ? snapshot : empty(bound),
    [snapshot, bound]);
  const visible = useMemo(() => {
    const filter = view.filter;
    return filter ? view.observations.filter(item =>
      item.productId.toLowerCase() === filter.productId.toLowerCase() &&
      item.unitProposalId.toLowerCase() === filter.unitProposalId.toLowerCase()) :
      view.observations;
  }, [view.observations, view.filter]);
  if (!allowed()) return null;
  const message = notice?.scope === bound ? notice.text : '';
  const retryFilter = notice?.scope === bound ? notice.retryFilter : null;
  const activeFilter = view.serverFilter ?? view.filter;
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

  function selectFilter(item: InternalUnverifiedStockObservation | null) {
    if (!isCurrent() || busy || pending.current || !view.loaded || view.serverFilter ||
        renderedGeneration !== generation.current) return;
    if (item && !view.observations.includes(item)) return;
    if (!item && !view.filter) return;
    // Only loaded, verified-scope observations can supply the local filter.
    generation.current++;
    setSnapshot({...view, filter: item ? {
      productId: item.productId, unitProposalId: item.unitProposalId,
    } : null});
  }

  async function load(more: boolean, selectedServerFilter: Filter | null = null) {
    // A native callback may arrive after its request or another page has completed.
    if (!isCurrent() || busy || pending.current ||
        renderedGeneration !== generation.current || (more && !hasNext)) return;
    // Only the current verified pair or a scope-bound transient failure may
    // supply a manual server query. Never recover a pair from error payloads.
    if (selectedServerFilter && (more ||
        (selectedServerFilter !== view.filter &&
          selectedServerFilter !== view.serverFilter &&
          selectedServerFilter !== retryFilter))) return;
    const serverFilter = more ? view.serverFilter : selectedServerFilter;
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
        ...(serverFilter ?? {}),
      });
      if (epoch !== generation.current || !isCurrent()) return;
      const prior = more ? view.observations : [];
      const ids = new Set(prior.map(item => item.id.toLowerCase()));
      for (const item of result.observations) {
        if (item.status !== 'PROPOSED_UNVERIFIED' ||
            item.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
            item.storeId.toLowerCase() !== storeId.toLowerCase() ||
            ids.has(item.id.toLowerCase()) ||
            (serverFilter && (item.productId.toLowerCase() !== serverFilter.productId.toLowerCase() ||
              item.unitProposalId.toLowerCase() !== serverFilter.unitProposalId.toLowerCase()))) {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        ids.add(item.id.toLowerCase());
      }
      setSnapshot({scope: bound, loaded: true, page: requestedPage,
        hasNext: result.hasNext, observations: [...prior, ...result.observations],
        filter: more ? view.filter : null, serverFilter});
    } catch (error) {
      if (epoch !== generation.current || !isCurrent()) return;
      // Historical count read failures never substitute cache or computed stock.
      setSnapshot(empty(bound));
      // Retain only the query intent for a transient transport failure, not
      // successful filter state or evidence. A manual retry starts at page zero.
      const transient = error instanceof PosApiFailure &&
        (error.kind === 'NETWORK_UNAVAILABLE' || error.kind === 'TIMEOUT');
      setNotice({scope: bound, text: feedback(error),
        retryFilter: transient ? serverFilter : null});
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
        accessibilityRole="button" accessibilityLabel={view.serverFilter ?
          'Aynı ürün ve birim sorgusunu yenile' : 'Onaysız sayım gözlemlerini görüntüle'}
        accessibilityState={{disabled: busy}} disabled={busy}
        style={[styles.button, busy && styles.disabled]}
        onPress={() => {void load(false, view.serverFilter);}}>
        <Text style={styles.buttonText}>{busy ? 'Yükleniyor…' : view.serverFilter ?
          'Aynı ürün ve birim sorgusunu yenile' : 'Gözlemleri görüntüle / yenile'}</Text>
      </Pressable>
      {view.loaded && view.observations.length === 0 ? (
        <Text testID="internal-stock-observations-empty" style={styles.hint}>
          {view.serverFilter ? 'Bu sunucu sorgusunda eşleşen gözlem dönmedi.' :
            'Bu mağazada onaysız sayım gözlemi bulunamadı.'}
        </Text>
      ) : null}
      {view.loaded ? (
        <Text testID="internal-stock-observations-loaded-count"
          accessibilityLiveRegion="polite" style={styles.hint}>
          {visible.length + ' / ' + view.observations.length + ' yüklenen gözlem'}
          {(view.serverFilter ? ' · Sunucu sorgusu, yalnız yüklenen sonuçlar' :
            ' · Yalnız yüklenen geçmiş') + (hasNext ? ' (daha fazla sayfa var)' : '')}
        </Text>
      ) : null}
      {activeFilter ? (
        <>
          <Text testID="internal-stock-observations-active-filter" style={styles.hint}>
            {(view.serverFilter ? 'Sunucu sorgusu: ' : 'Ürün ve onaysız birim filtresi: ') +
              activeFilter.productId + ' / ' + activeFilter.unitProposalId}
          </Text>
          {view.filter && !view.serverFilter ? (
            <Pressable testID="internal-stock-observations-server-filter"
              accessibilityRole="button" accessibilityLabel="Aynı ürün ve birimi sunucuda sorgula"
              accessibilityState={{disabled: busy}} disabled={busy}
              style={[styles.button, busy && styles.disabled]}
              onPress={() => {void load(false, view.filter);}}>
              <Text style={styles.buttonText}>Aynı ürün ve birimi sunucuda sorgula</Text>
            </Pressable>
          ) : null}
          <Pressable testID="internal-stock-observations-clear-filter"
            accessibilityRole="button" accessibilityLabel="Sayım gözlemi filtresini temizle"
            accessibilityState={{disabled: busy}} disabled={busy}
            style={[styles.button, busy && styles.disabled]}
            onPress={() => {if (view.serverFilter) void load(false); else selectFilter(null);}}>
            <Text style={styles.buttonText}>{view.serverFilter ?
              'Tüm geçmişi yeniden sorgula' : 'Tüm yüklenen gözlemler'}</Text>
          </Pressable>
        </>
      ) : null}
      {visible.map(item => (
        <View key={item.id} style={styles.item}
          testID={'internal-stock-observation-item-' + item.id}>
          <Text style={styles.itemTitle}>ONAYSIZ · {item.id}</Text>
          <Text style={styles.hint}>Ürün kimliği: {item.productId}</Text>
          <Text style={styles.hint}>Onaysız birim önerisi: {item.unitProposalId}</Text>
          <Text style={styles.hint}>
            Gözlenen atom miktarı: {String(item.quantityAtoms)} (STOK BAKİYESİ DEĞİL)
          </Text>
          {!activeFilter ? (
            <Pressable testID={'internal-stock-observation-filter-' + item.id}
              accessibilityRole="button" accessibilityLabel="Bu ürün ve onaysız birimi filtrele"
              accessibilityState={{disabled: busy}} disabled={busy}
              style={[styles.button, busy && styles.disabled]}
              onPress={() => selectFilter(item)}>
              <Text style={styles.buttonText}>Bu ürün ve birimi filtrele</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
      {view.loaded && visible.length >= 2 ? (
        <InternalStockObservationComparisonPanel
          palette={palette} baseUrl={baseUrl} session={session}
          merchantId={merchantId} storeId={storeId}
          observations={visible}/>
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
      {retryFilter ? (
        <>
          <Text style={styles.hint}>
            Önceki sonuçlar temizlendi. Aynı sorgu ilk sayfadan yeniden başlar.
          </Text>
          <Pressable testID="internal-stock-observations-retry-filter"
            accessibilityRole="button"
            accessibilityLabel="Aynı ürün ve birim sorgusunu baştan dene"
            accessibilityState={{disabled: busy}} disabled={busy}
            style={[styles.button, busy && styles.disabled]}
            onPress={() => {void load(false, retryFilter);}}>
            <Text style={styles.buttonText}>Aynı ürün ve birim sorgusunu baştan dene</Text>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}
