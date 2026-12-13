import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure,
  type InternalProductCategoryProposalReceipt,
  type InternalUnverifiedCategory,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string; productId: string;
  categories?: readonly InternalUnverifiedCategory[];
}>;
type Scope = Readonly<{
  session: PosSessionSnapshot; context: PosSessionSnapshot['context'];
  bearer: string; expiresAt: string; userId: string; role: string;
  merchantId: string; storeId: string; productId: string; baseUrl: string;
}>;
type Page = Readonly<{
  scope: Scope; loaded: boolean; page: number; hasNext: boolean;
  assignments: readonly InternalProductCategoryProposalReceipt[];
}>;
type Notice = Readonly<{scope: Scope; text: string}>;
type Filter = Readonly<{scope: Scope; categoryId: string}>;
const empty = (scope: Scope): Page => ({
  scope, loaded: false, page: 0, hasNext: false, assignments: [],
});
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function describe(error: unknown): string {
  if (!(error instanceof PosApiFailure)) return 'İlişki geçmişi alınamadı.';
  if (error.kind === 'UNAUTHORIZED') return 'Oturum sona erdi. Yeniden giriş yap.';
  if (error.kind === 'FORBIDDEN') return 'İlişki geçmişini görme yetkin yok.';
  if (error.kind === 'HTTP_ERROR' && error.status === 404) {
    return 'Kategori önerisi geçmişi bu sunucuda kapalı veya bulunamadı.';
  }
  if (error.kind === 'INVALID_RESPONSE') return 'İlişki geçmişi doğrulanamadı.';
  if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE') {
    return 'Bağlantı yok. İlişki geçmişini manuel yeniden yükle.';
  }
  return 'İlişki geçmişi alınamadı.';
}

/** Only previously PROPOSED_UNVERIFIED links, not a cashier product taxonomy. */
export default function InternalProductCategoryHistoryPanel({
  palette, baseUrl, session, merchantId, storeId, productId,
  categories = [],
}: Props) {
  const role = session.context.merchants.find(m => m.id === merchantId)?.role ?? '';
  const proposed: Scope = {
    session, context: session.context, bearer: session.accessToken,
    expiresAt: session.accessTokenExpiresAt, userId: session.user.id,
    role, merchantId, storeId, productId, baseUrl,
  };
  const scopeRef = useRef<Scope>(proposed);
  const old = scopeRef.current;
  if (old.session !== proposed.session || old.context !== proposed.context ||
      old.bearer !== proposed.bearer || old.expiresAt !== proposed.expiresAt ||
      old.userId !== proposed.userId || old.role !== proposed.role ||
      old.merchantId !== proposed.merchantId || old.storeId !== proposed.storeId ||
      old.productId !== proposed.productId || old.baseUrl !== proposed.baseUrl) {
    scopeRef.current = proposed;
  }
  const bound = scopeRef.current;
  const [history, setHistory] = useState<Page>(() => empty(bound));
  const [notice, setNotice] = useState<Notice | null>(null);
  const [filter, setFilter] = useState<Filter | null>(null);
  const [busy, setBusy] = useState(false);
  const epoch = useRef(0);
  const pending = useRef(false);
  const mounted = useRef(true);
  const renderedEpoch = epoch.current;

  const allowed = () => {
    const merchant = session.context.merchants.find(m => m.id === merchantId);
    return sessionHasValidScope(session) &&
      (merchant?.role === 'OWNER' || merchant?.role === 'MANAGER') &&
      merchant.stores.some(store => store.id === storeId) &&
      same(session.user.id, session.context.userId) &&
      merchant.role === bound.role;
  };
  // Native foreground state can change before the JS listener runs.
  const current = () => AppState.currentState === 'active' &&
    mounted.current && scopeRef.current === bound &&
    allowed() && session.context === bound.context &&
    session.accessToken === bound.bearer &&
    session.accessTokenExpiresAt === bound.expiresAt &&
    session.user.id === bound.userId;

  const reset = () => {
    epoch.current++;
    pending.current = false;
    setBusy(false);
    setHistory(empty(scopeRef.current));
    setNotice(null);
    setFilter(null);
  };
  useEffect(() => {
    reset();
  }, [session, session.context, session.user.id,
    session.accessToken, session.accessTokenExpiresAt,
    merchantId, storeId, productId, role, baseUrl]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        scopeRef.current = {...scopeRef.current};
        reset();
      }
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      pending.current = false;
      scopeRef.current = {...scopeRef.current};
    };
  }, []);

  if (!allowed()) return null;
  const view = history.scope === bound ? history : empty(bound);
  const message = notice?.scope === bound ? notice.text : '';
  const activeFilter = filter?.scope === bound &&
    view.assignments.some(item => same(item.categoryId, filter.categoryId))
      ? filter.categoryId : null;
  const displayed = activeFilter === null ? view.assignments :
    view.assignments.filter(item => same(item.categoryId, activeFilter));
  const categoryIds = view.assignments.map(item => item.categoryId);
  const canMore = view.loaded && view.hasNext && view.page < 1000;

  async function load(more: boolean) {
    if (!current() || busy || pending.current || renderedEpoch !== epoch.current ||
        (more && !canMore)) return;
    const requestedPage = more ? view.page + 1 : 0;
    const ticket = ++epoch.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    if (!more) {
      setFilter(null);
      setHistory(empty(bound));
    }
    try {
      const result = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).listInternalProductCategoryProposalHistory({
        accessToken: bound.bearer, merchantId, storeId, productId,
        page: requestedPage, limit: 20,
      });
      if (ticket !== epoch.current || !current()) return;
      if (!same(result.merchantId, merchantId) ||
          !same(result.storeId, storeId) ||
          !same(result.productId, productId) ||
          result.page !== requestedPage || result.limit !== 20 ||
          result.assignments.length > 20 ||
          (result.hasNext && result.assignments.length !== 20)) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      const previous = more ? view.assignments : [];
      const ids = new Set(previous.map(item => item.id.toLowerCase()));
      const pairs = new Set(previous.map(item => item.categoryId.toLowerCase()));
      for (const item of result.assignments) {
        if (item.status !== 'PROPOSED_UNVERIFIED' ||
            !same(item.merchantId, merchantId) ||
            !same(item.productId, productId) ||
            ids.has(item.id.toLowerCase()) ||
            pairs.has(item.categoryId.toLowerCase())) {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        ids.add(item.id.toLowerCase());
        pairs.add(item.categoryId.toLowerCase());
      }
      setHistory({scope: bound, loaded: true, page: requestedPage,
        hasNext: result.hasNext, assignments: [...previous, ...result.assignments]});
    } catch (error) {
      if (ticket !== epoch.current || !current()) return;
      setHistory(empty(bound));
      setFilter(null);
      setNotice({scope: bound, text: describe(error)});
    } finally {
      if (ticket === epoch.current && current()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  function select(categoryId: string | null) {
    if (!current() || busy || pending.current || renderedEpoch !== epoch.current ||
        (categoryId !== null && !categoryIds.some(id => same(id, categoryId)))) {
      return;
    }
    setFilter(categoryId === null ? null : {scope: bound, categoryId});
  }
  function labelFor(id: string): string {
    const known = categories.find(c => same(c.id, id) &&
      same(c.merchantId, merchantId) && c.status === 'PROPOSED_UNVERIFIED');
    return known ? known.displayName + ' · ' + known.code : 'Kategori önerisi ID: ' + id;
  }

  const styles = StyleSheet.create({
    panel: {borderColor: palette.border, borderWidth: 1, borderRadius: 12,
      backgroundColor: palette.surface, padding: space.md, marginTop: space.md},
    title: {color: palette.ink, fontWeight: '800', fontSize: 16},
    hint: {color: palette.muted, marginTop: space.sm, fontSize: 14, lineHeight: 21},
    row: {borderTopColor: palette.border, borderTopWidth: 1,
      paddingVertical: space.sm, marginTop: space.md},
    name: {color: palette.ink, fontWeight: '700', fontSize: 15},
    button: {borderWidth: 1, borderColor: palette.border, borderRadius: 10,
      backgroundColor: palette.surfaceAlt, minHeight: layoutTokens.minTouchTarget,
      alignItems: 'center', justifyContent: 'center',
      paddingHorizontal: space.md, marginTop: space.md},
    selected: {borderColor: palette.accent, borderWidth: 2},
    buttonText: {color: palette.ink, fontWeight: '700', fontSize: 15},
    disabled: {opacity: 0.45},
    notice: {color: palette.caution, marginTop: space.md, lineHeight: 21},
  });
  return (
    <View testID="internal-product-category-history" style={styles.panel}>
      <Text style={styles.title}>Ürünün ONAYSIZ kategori ilişki geçmişi</Text>
      <Text style={styles.hint}>
        Sadece yönetici incelemesi. Bu eşleştirmeler satış kategori ağacı,
        fiyat, stok, KDV veya ürün filtreleme yetkisi değildir.
      </Text>
      <Pressable testID="internal-product-category-history-refresh"
        accessibilityRole="button"
        accessibilityLabel="Ürünün onaysız kategori ilişki geçmişini yükle"
        accessibilityState={{disabled: busy}} disabled={busy}
        style={[styles.button, busy && styles.disabled]}
        onPress={() => {void load(false);}}>
        <Text style={styles.buttonText}>
          {busy ? 'Yükleniyor…' : 'İlişki geçmişini görüntüle / yenile'}
        </Text>
      </Pressable>
      {view.loaded && view.assignments.length === 0 ? (
        <Text testID="internal-product-category-history-empty" style={styles.hint}>
          Bu ürün için geçmiş onaysız kategori ilişkisi bulunamadı.
        </Text>
      ) : null}
      {view.loaded && view.assignments.length > 0 ? (
        <>
          <Text testID="internal-product-category-history-count"
            accessibilityLiveRegion="polite" style={styles.hint}>
            {displayed.length + ' / ' + view.assignments.length + ' yüklenen ilişki'}
          </Text>
          {canMore ? (
            <Text style={styles.hint}>Filtre yalnızca yüklenen ilişkileri kapsar.</Text>
          ) : null}
          <Pressable testID="internal-product-category-history-all"
            accessibilityRole="radio"
            accessibilityLabel="Tüm yüklenen onaysız kategori ilişkileri"
            accessibilityState={{checked: activeFilter === null, disabled: busy}}
            disabled={busy}
            style={[styles.button, activeFilter === null && styles.selected, busy && styles.disabled]}
            onPress={() => select(null)}>
            <Text style={styles.buttonText}>Tüm yüklenen ilişkiler</Text>
          </Pressable>
          {categoryIds.map(id => (
            <Pressable key={id} testID={'internal-product-category-history-filter-' + id}
              accessibilityRole="radio"
              accessibilityLabel={'Sadece ONAYSIZ ' + labelFor(id)}
              accessibilityState={{checked: activeFilter !== null &&
                same(activeFilter, id), disabled: busy}}
              disabled={busy}
              style={[styles.button, activeFilter !== null &&
                same(activeFilter, id) && styles.selected, busy && styles.disabled]}
              onPress={() => select(id)}>
              <Text style={styles.buttonText}>{labelFor(id)}</Text>
            </Pressable>
          ))}
        </>
      ) : null}
      {displayed.map(item => (
        <View testID={'internal-product-category-history-item-' + item.id}
          key={item.id} style={styles.row}>
          <Text style={styles.name}>ONAYSIZ İLİŞKİ · {labelFor(item.categoryId)}</Text>
          <Text style={styles.hint}>Kategori ID: {item.categoryId}</Text>
          <Text style={styles.hint}>Kaynak mağaza: {item.originStoreId}</Text>
          <Text style={styles.hint}>Satışta kullanılmaz. Ürün kategori yetkisi değildir.</Text>
        </View>
      ))}
      {canMore ? (
        <Pressable testID="internal-product-category-history-more"
          accessibilityRole="button"
          accessibilityLabel="Daha fazla onaysız kategori ilişkisi getir"
          accessibilityState={{disabled: busy}} disabled={busy}
          style={[styles.button, busy && styles.disabled]}
          onPress={() => {void load(true);}}>
          <Text style={styles.buttonText}>Sonraki geçmiş sayfası</Text>
        </Pressable>
      ) : null}
      {message ? (
        <Text testID="internal-product-category-history-notice"
          accessibilityLiveRegion="polite" style={styles.notice}>{message}</Text>
      ) : null}
    </View>
  );
}
