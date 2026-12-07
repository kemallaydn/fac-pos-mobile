import React, {useEffect, useRef, useState} from 'react';
import InternalUnitProposalCreatePanel from './InternalUnitProposalCreatePanel';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalUnverifiedUnitProposal,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';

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
  units: readonly InternalUnverifiedUnitProposal[];
}>;
const empty = (scope: Scope): State => ({
  scope, loaded: false, page: 0, hasNext: false, units: [],
});

/** Merchant-wide operator unit proposals are NOT an approved unit/scale catalogue. */
export default function InternalUnitProposalPanel({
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
  const pending = useRef(false);

  const allowed = () => {
    const merchant = session.context.merchants.find(m => m.id === merchantId);
    return sessionHasValidScope(session) &&
      (merchant?.role === 'OWNER' || merchant?.role === 'MANAGER') &&
      merchant.stores.some(store => store.id === storeId);
  };
  const isCurrent = () => scopeRef.current === bound && allowed() &&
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
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      scopeRef.current = {...scopeRef.current};
      clear();
    });
    return () => sub.remove();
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
    if (!(error instanceof PosApiFailure)) return 'Birim önerileri alınamadı.';
    if (error.kind === 'UNAUTHORIZED') return 'Oturum sona erdi. Yeniden giriş yap.';
    if (error.kind === 'FORBIDDEN') return 'Bu mağazada birim önerilerine erişim yetkin yok.';
    if (error.kind === 'HTTP_ERROR' && error.status === 404) {
      return 'Birim önerileri bu sunucuda kapalı.';
    }
    if (error.kind === 'INVALID_RESPONSE') return 'Sunucudaki birim önerileri doğrulanamadı.';
    if (error.kind === 'NETWORK_UNAVAILABLE' || error.kind === 'TIMEOUT') {
      return 'Bağlantı yok. Birim önerilerini manuel yenile.';
    }
    return 'Birim önerileri alınamadı.';
  }

  async function load(more: boolean) {
    if (!isCurrent() || pending.current || (more && !hasNext)) return;
    const requestedPage = more ? view.page + 1 : 0;
    const epoch = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    if (!more) setSnapshot(empty(bound));
    try {
      const result = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).listInternalUnitProposals({
        accessToken: bound.bearer, merchantId, storeId,
        page: requestedPage, limit: 20,
      });
      if (epoch !== generation.current || !isCurrent()) return;
      const prior = more ? view.units : [];
      const ids = new Set(prior.map(x => x.id.toLowerCase()));
      const codes = new Set(prior.map(x => x.unitCode));
      for (const item of result.units) {
        if (item.status !== 'PROPOSED_UNVERIFIED' ||
            item.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
            ids.has(item.id.toLowerCase()) || codes.has(item.unitCode)) {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        ids.add(item.id.toLowerCase());
        codes.add(item.unitCode);
      }
      setSnapshot({scope: bound, loaded: true, page: requestedPage,
        hasNext: result.hasNext, units: [...prior, ...result.units]});
    } catch (error) {
      if (epoch !== generation.current || !isCurrent()) return;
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
    <View testID="internal-unit-proposals-panel" style={styles.panel}>
      <Text style={styles.title}>Ölçü birimi önerileri (ONAYSIZ)</Text>
      <Text style={styles.hint}>
        Bu kayıtlar yalnızca işletmenin önerdiği birim tanımlarıdır.
        Onaylı dönüşüm, kalibreli tartı, fiyat veya stok yetkisi değildir.
      </Text>
      <InternalUnitProposalCreatePanel
        palette={palette} baseUrl={baseUrl} session={session}
        merchantId={merchantId} storeId={storeId}/>
      <Pressable testID="internal-unit-proposals-refresh"
        accessibilityRole="button" accessibilityLabel="Onaysız birim önerilerini görüntüle"
        accessibilityState={{disabled: busy}} disabled={busy}
        style={[styles.button, busy && styles.disabled]}
        onPress={() => {void load(false);}}>
        <Text style={styles.buttonText}>
          {busy ? 'Yükleniyor…' : 'Birim önerilerini görüntüle / yenile'}
        </Text>
      </Pressable>
      {view.loaded && view.units.length === 0 ? (
        <Text testID="internal-unit-proposals-empty" style={styles.hint}>
          Bu işletmede onaysız birim önerisi bulunamadı.
        </Text>
      ) : null}
      {view.units.map(unit => (
        <View key={unit.id} testID={'internal-unit-proposal-item-' + unit.id}
          style={styles.item}>
          <Text style={styles.itemTitle}>{unit.unitCode} · ONAYSIZ ÖNERİ</Text>
          <Text style={styles.hint}>
            Boyut: {unit.dimension} · Önerilen ondalık basamak: {String(unit.proposedFractionalDigits)}
          </Text>
          <Text style={styles.hint}>Kaynak mağaza: {unit.originStoreId}</Text>
          <Text style={styles.hint}>Birim onayı yok; satışta kullanılmaz.</Text>
        </View>
      ))}
      {hasNext ? (
        <Pressable testID="internal-unit-proposals-more"
          accessibilityRole="button" accessibilityLabel="Sonraki birim önerisi sayfası"
          accessibilityState={{disabled: busy}} disabled={busy}
          style={[styles.button, busy && styles.disabled]}
          onPress={() => {void load(true);}}>
          <Text style={styles.buttonText}>Daha fazla öneri</Text>
        </Pressable>
      ) : null}
      {message ? (
        <Text testID="internal-unit-proposals-notice"
          accessibilityLiveRegion="polite" style={styles.notice}>{message}</Text>
      ) : null}
    </View>
  );
}
