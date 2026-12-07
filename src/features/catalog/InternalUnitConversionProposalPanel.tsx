import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure,
  type InternalUnverifiedUnitConversionCandidate,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string;
}>;
type Scope = Readonly<{
  session: PosSessionSnapshot; context: PosSessionSnapshot['context'];
  bearer: string; expiresAt: string; userId: string; role: string;
  merchantId: string; storeId: string; baseUrl: string;
}>;
type History = Readonly<{
  scope: Scope; loaded: boolean; page: number; hasNext: boolean;
  candidates: readonly InternalUnverifiedUnitConversionCandidate[];
}>;
type Notice = Readonly<{scope: Scope; message: string}>;
const empty = (scope: Scope): History => ({
  scope, loaded: false, page: 0, hasNext: false, candidates: [],
});
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function feedback(error: unknown): string {
  if (!(error instanceof PosApiFailure)) return 'Dönüşüm önerileri alınamadı.';
  if (error.kind === 'UNAUTHORIZED') return 'Oturum sona erdi. Yeniden giriş yap.';
  if (error.kind === 'FORBIDDEN') return 'Bu mağazada dönüşüm önerilerini görme yetkin yok.';
  if (error.kind === 'HTTP_ERROR' && error.status === 404) {
    return 'Dönüşüm önerileri bu sunucuda kapalı veya bulunamadı.';
  }
  if (error.kind === 'INVALID_RESPONSE') return 'Dönüşüm önerileri doğrulanamadı.';
  if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE') {
    return 'Bağlantı yok. Dönüşüm önerilerini manuel yenile.';
  }
  return 'Dönüşüm önerileri alınamadı.';
}

/** Read-only UNVERIFIED candidate history. Never applies a ratio to a quantity. */
export default function InternalUnitConversionProposalPanel({
  palette, baseUrl, session, merchantId, storeId,
}: Props) {
  const role = session.context.merchants.find(m => m.id === merchantId)?.role ?? 'UNKNOWN';
  const next: Scope = {
    session, context: session.context, bearer: session.accessToken,
    expiresAt: session.accessTokenExpiresAt, userId: session.user.id,
    role, merchantId, storeId, baseUrl,
  };
  const scopeRef = useRef<Scope>(next);
  const prior = scopeRef.current;
  if (prior.session !== next.session || prior.context !== next.context ||
      prior.bearer !== next.bearer || prior.expiresAt !== next.expiresAt ||
      prior.userId !== next.userId || prior.role !== next.role ||
      prior.merchantId !== next.merchantId || prior.storeId !== next.storeId ||
      prior.baseUrl !== next.baseUrl) {
    scopeRef.current = next;
  }
  const bound = scopeRef.current;
  const [history, setHistory] = useState<History>(() => empty(bound));
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const epoch = useRef(0);
  const pending = useRef(false);
  const mounted = useRef(true);

  const permitted = () => {
    const merchant = session.context.merchants.find(m => m.id === merchantId);
    return sessionHasValidScope(session) &&
      (merchant?.role === 'OWNER' || merchant?.role === 'MANAGER') &&
      merchant.stores.some(store => store.id === storeId) &&
      same(session.user.id, session.context.userId) &&
      session.accessToken === bound.bearer &&
      session.accessTokenExpiresAt === bound.expiresAt &&
      session.context === bound.context &&
      session.user.id === bound.userId && merchant.role === bound.role;
  };
  const current = () => mounted.current && scopeRef.current === bound && permitted();
  const reset = () => {
    epoch.current++;
    pending.current = false;
    setHistory(empty(scopeRef.current));
    setNotice(null);
    setBusy(false);
  };
  useEffect(() => {
    reset();
  }, [session, session.context, session.accessToken,
    session.accessTokenExpiresAt, session.user.id, role,
    merchantId, storeId, baseUrl]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        scopeRef.current = {...scopeRef.current};
        reset();
      }
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      epoch.current++;
      pending.current = false;
      scopeRef.current = {...scopeRef.current};
    };
  }, []);

  if (!permitted()) return null;
  const view = history.scope === bound ? history : empty(bound);
  const message = notice?.scope === bound ? notice.message : '';
  const hasNext = view.loaded && view.hasNext && view.page < 1000;

  async function load(more: boolean) {
    if (!current() || pending.current ||
        (more && !hasNext)) return;
    const requestedPage = more ? view.page + 1 : 0;
    const requestEpoch = ++epoch.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    if (!more) setHistory(empty(bound));
    try {
      const result = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).listInternalUnitConversionProposals({
        accessToken: bound.bearer, merchantId, storeId,
        page: requestedPage, limit: 20,
      });
      if (requestEpoch !== epoch.current || !current()) return;
      if (result.page !== requestedPage || result.limit !== 20 ||
          !same(result.merchantId, merchantId) ||
          !same(result.storeId, storeId) ||
          result.candidates.length > 20 ||
          (result.hasNext && result.candidates.length !== 20)) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      const before = more ? view.candidates : [];
      const ids = new Set(before.map(candidate => candidate.id.toLowerCase()));
      const pairs = new Set(before.map(candidate =>
        candidate.lowerUnitId.toLowerCase() + '/' +
        candidate.upperUnitId.toLowerCase()));
      for (const candidate of result.candidates) {
        const pair = candidate.lowerUnitId.toLowerCase() + '/' +
          candidate.upperUnitId.toLowerCase();
        if (candidate.status !== 'PROPOSED_UNVERIFIED' ||
            !same(candidate.merchantId, merchantId) ||
            ids.has(candidate.id.toLowerCase()) || pairs.has(pair) ||
            !/^(?:0|[1-9][0-9]*)$/.test(candidate.numerator) ||
            !/^(?:0|[1-9][0-9]*)$/.test(candidate.denominator)) {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        ids.add(candidate.id.toLowerCase());
        pairs.add(pair);
      }
      setHistory({scope: bound, loaded: true, page: requestedPage,
        hasNext: result.hasNext, candidates: [...before, ...result.candidates]});
    } catch (error) {
      if (requestEpoch !== epoch.current || !current()) return;
      setHistory(empty(bound));
      setNotice({scope: bound, message: feedback(error)});
    } finally {
      if (requestEpoch === epoch.current && current()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  const styles = StyleSheet.create({
    panel: {backgroundColor: palette.surface, borderColor: palette.border,
      borderWidth: 1, borderRadius: 12, padding: space.md, marginTop: space.lg},
    title: {fontSize: 17, fontWeight: '800', color: palette.ink},
    hint: {fontSize: 14, lineHeight: 21, marginTop: space.sm, color: palette.muted},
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
  return (
    <View testID="internal-unit-conversions-panel" style={styles.panel}>
      <Text style={styles.title}>Birim dönüşüm önerileri (ONAYSIZ)</Text>
      <Text style={styles.hint}>
        Bu oranlar yalnızca tarihsel öneridir. Dönüşüm hesabı yapılmaz.
        Onaylı ölçü, stok, fiyat, tartı veya satış yetkisi değildir.
      </Text>
      <Pressable testID="internal-unit-conversions-refresh"
        accessibilityRole="button"
        accessibilityLabel="Onaysız birim dönüşüm önerilerini görüntüle"
        accessibilityState={{disabled: busy}} disabled={busy}
        style={[styles.button, busy && styles.disabled]}
        onPress={() => {void load(false);}}>
        <Text style={styles.buttonText}>
          {busy ? 'Yükleniyor…' : 'Dönüşüm önerilerini görüntüle / yenile'}
        </Text>
      </Pressable>
      {view.loaded && view.candidates.length === 0 ? (
        <Text testID="internal-unit-conversions-empty" style={styles.hint}>
          Bu işletmede onaysız birim dönüşüm önerisi bulunamadı.
        </Text>
      ) : null}
      {view.candidates.map(candidate => (
        <View key={candidate.id}
          testID={'internal-unit-conversion-item-' + candidate.id}
          style={styles.item}>
          <Text style={styles.itemTitle}>ONAYSIZ DÖNÜŞÜM ÖNERİSİ</Text>
          <Text style={styles.hint}>Alt birim ID: {candidate.lowerUnitId}</Text>
          <Text style={styles.hint}>Üst birim ID: {candidate.upperUnitId}</Text>
          <Text style={styles.hint}>
            Önerilen tam oran: {candidate.numerator} / {candidate.denominator}
          </Text>
          <Text style={styles.hint}>Kaynak mağaza: {candidate.originStoreId}</Text>
          <Text style={styles.hint}>Satışta veya stokta uygulanmaz.</Text>
        </View>
      ))}
      {hasNext ? (
        <Pressable testID="internal-unit-conversions-more"
          accessibilityRole="button"
          accessibilityLabel="Sonraki onaysız dönüşüm önerisi sayfası"
          accessibilityState={{disabled: busy}} disabled={busy}
          style={[styles.button, busy && styles.disabled]}
          onPress={() => {void load(true);}}>
          <Text style={styles.buttonText}>Daha fazla öneri</Text>
        </Pressable>
      ) : null}
      {message ? (
        <Text testID="internal-unit-conversions-notice"
          accessibilityLiveRegion="polite" style={styles.notice}>{message}</Text>
      ) : null}
    </View>
  );
}
