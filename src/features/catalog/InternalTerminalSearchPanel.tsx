import React, {useEffect, useRef, useState} from 'react';
import InternalCatalogResultPicker from './InternalCatalogResultPicker';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalProductListItem,
} from '../../infrastructure/http/PosApiClient';
import {
  sessionHasValidScope, type PosSessionSnapshot, type PosStoreSelection,
} from '../session/posSessionModel';
import {resolveVerifiedTerminalStore} from '../terminal/terminalScopeModel';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONTROL = /[\u0000-\u001f\u007f]/;
type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  store: PosStoreSelection; terminalId: string;
}>;
type Scope = Readonly<{
  session: PosSessionSnapshot; bearer: string; expiresAt: string;
  context: PosSessionSnapshot['context']; userId: string;
  merchantId: string; storeId: string; terminalId: string;
  baseUrl: string; role: string;
}>;
type Page = Readonly<{
  scope: Scope; query: string; loaded: boolean;
  page: number; hasNext: boolean; products: readonly InternalProductListItem[];
}>;
const empty = (scope: Scope): Page => ({
  scope, query: '', loaded: false, page: 0, hasNext: false, products: [],
});
const validQuery = (q: string) => q.length >= 2 && q.length <= 64 &&
  q === q.trim() && !CONTROL.test(q);

function describe(error: unknown): string {
  if (!(error instanceof PosApiFailure)) return 'Dahili ürün araması yapılamadı.';
  if (error.kind === 'UNAUTHORIZED') return 'Oturum sona erdi. Yeniden giriş yap.';
  if (error.kind === 'FORBIDDEN') return 'Mağaza veya terminal yetkisi geçersiz.';
  if (error.kind === 'HTTP_ERROR' && error.status === 404) {
    return 'Dahili ürün araması bu sunucuda kapalı.';
  }
  if (error.kind === 'NETWORK_UNAVAILABLE' || error.kind === 'TIMEOUT') {
    return 'Bağlantı yok. Eski sonuçlar gösterilmiyor.';
  }
  if (error.kind === 'INVALID_RESPONSE') return 'Ürün kimliği doğrulanamadı.';
  return 'Dahili ürün araması tamamlanamadı.';
}

/** Voluntary INTERNAL identity-only browser. Never changes basket or sale state. */
export default function InternalTerminalSearchPanel({
  palette, baseUrl, session, store, terminalId,
}: Props) {
  const role = session.context.merchants.find(m => m.id === store.merchantId)?.role ?? '';
  const proposed: Scope = {
    session, bearer: session.accessToken, expiresAt: session.accessTokenExpiresAt,
    context: session.context, userId: session.user.id,
    merchantId: store.merchantId, storeId: store.storeId,
    terminalId, baseUrl, role,
  };
  const scopeRef = useRef<Scope>(proposed);
  const prior = scopeRef.current;
  if (prior.session !== proposed.session || prior.bearer !== proposed.bearer ||
      prior.expiresAt !== proposed.expiresAt || prior.context !== proposed.context ||
      prior.userId !== proposed.userId || prior.merchantId !== proposed.merchantId ||
      prior.storeId !== proposed.storeId || prior.terminalId !== proposed.terminalId ||
      prior.baseUrl !== proposed.baseUrl || prior.role !== proposed.role) {
    scopeRef.current = proposed;
  }
  const scope = scopeRef.current;
  const [query, setQuery] = useState('');
  const queryRef = useRef('');
  const intentRef = useRef(0);
  const renderedIntent = intentRef.current;
  const [page, setPage] = useState<Page>(() => empty(scope));
  const [notice, setNotice] = useState<Readonly<{scope: Scope; text: string; query: string}> | null>(null);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const pending = useRef(false);
  const visiblePage = page.scope === scope ? page : empty(scope);
  const allowed = () => {
    const verified = resolveVerifiedTerminalStore(session, store);
    return !!verified && sessionHasValidScope(session) && UUID.test(terminalId) &&
      (scope.role === 'OWNER' || scope.role === 'MANAGER' || scope.role === 'CASHIER') &&
      verified.merchantId === scope.merchantId &&
      verified.storeId === scope.storeId &&
      session.accessToken === scope.bearer &&
      session.accessTokenExpiresAt === scope.expiresAt &&
      session.user.id === scope.userId && session.context === scope.context &&
      session.context.merchants.find(m => m.id === scope.merchantId)?.role === scope.role;
  };
  // A native Enter event may arrive before the dialog's AppState dismissal.
  const current = () => scopeRef.current === scope && allowed() &&
    AppState.currentState === 'active';
  const reset = () => {
    generation.current++;
    intentRef.current++;
    pending.current = false;
    queryRef.current = '';
    setQuery('');
    setPage(empty(scopeRef.current));
    setNotice(null);
    setBusy(false);
  };
  useEffect(() => {
    reset();
  // Session/store/terminal changes are revocations, not background refreshes.
  }, [session, session.accessToken, session.accessTokenExpiresAt, session.context,
    session.user.id, baseUrl, store.merchantId, store.storeId, terminalId, role]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') reset();
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => () => {
    generation.current++;
    intentRef.current++;
    pending.current = false;
    scopeRef.current = {...scopeRef.current};
  }, []);

  function edit(value: string) {
    if (!current()) return;
    generation.current++;
    intentRef.current++;
    pending.current = false;
    queryRef.current = value;
    setQuery(value);
    setPage(empty(scope));
    setNotice(null);
    setBusy(false);
  }

  const canSearch = current() && validQuery(query) && !busy && !pending.current;
  const canMore = canSearch && visiblePage.loaded &&
    visiblePage.query === query && visiblePage.hasNext && visiblePage.page < 1000;

  async function load(more: boolean) {
    if (!current() || !canSearch || pending.current ||
        renderedIntent !== intentRef.current ||
        queryRef.current !== query || !validQuery(query) || (more && !canMore)) return;
    // Consume this render's action before starting the request. A delayed
    // native callback must not replay an earlier page after a newer success.
    intentRef.current++;
    const requestedPage = more ? visiblePage.page + 1 : 0;
    const epoch = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    if (!more) setPage(empty(scope));
    try {
      const response = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).searchInternalCatalog({
        accessToken: session.accessToken, merchantId: store.merchantId,
        storeId: store.storeId, terminalId, query, page: requestedPage, limit: 20,
      });
      if (generation.current !== epoch || !current() || queryRef.current !== query) return;
      const previous = more ? visiblePage.products : [];
      const ids = new Set(previous.map(item => item.id.toLowerCase()));
      const codes = new Set(previous.flatMap(item => item.barcodes));
      for (const item of response.products) {
        if (ids.has(item.id.toLowerCase()) || item.barcodes.some(b => codes.has(b))) {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        ids.add(item.id.toLowerCase());
        item.barcodes.forEach(b => codes.add(b));
      }
      setPage({scope, query, loaded: true, page: requestedPage,
        hasNext: response.hasNext, products: [...previous, ...response.products]});
    } catch (error) {
      if (generation.current !== epoch || !current() || queryRef.current !== query) return;
      setPage(empty(scope));
      setNotice({scope, text: describe(error), query});
    } finally {
      if (generation.current === epoch && current()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  if (!allowed()) return null;
  const rows = current() && visiblePage.loaded && visiblePage.query === query
    ? visiblePage.products : [];
  const styles = StyleSheet.create({
    card: {backgroundColor: palette.surface, borderColor: palette.border,
      borderWidth: 1, borderRadius: 16, padding: space.lg, marginTop: space.lg},
    title: {color: palette.ink, fontSize: 18, fontWeight: '800'},
    hint: {color: palette.muted, fontSize: 14, marginTop: space.sm, lineHeight: 21},
    input: {backgroundColor: palette.surfaceAlt, borderColor: palette.border,
      color: palette.ink, borderWidth: 1, borderRadius: 10,
      minHeight: layoutTokens.minTouchTarget, paddingHorizontal: space.md,
      marginTop: space.md, fontSize: 16},
    button: {minHeight: layoutTokens.minTouchTarget, borderRadius: 10,
      backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: palette.border,
      justifyContent: 'center', alignItems: 'center', marginTop: space.md,
      paddingHorizontal: space.lg},
    buttonLabel: {color: palette.ink, fontWeight: '800', fontSize: 15},
    disabled: {opacity: 0.45},
    notice: {color: palette.caution, lineHeight: 20, marginTop: space.md},
  });
  const message = notice?.scope === scope && notice.query === query ? notice.text : '';
  return (
    <View testID="internal-terminal-search-panel" style={styles.card}>
      <Text style={styles.title}>Dahili ürün ara</Text>
      <Text style={styles.hint}>
        Yalnız ürün adı, SKU ve barkod kimliği. Fiyat, stok, KDV ve satış yetkisi yok.
        Sonuç sepete eklenmez.
      </Text>
      <TextInput testID="internal-terminal-search-input"
        accessibilityLabel="Ürün adı, SKU veya barkod ara"
        value={query} onChangeText={edit} maxLength={64}
        editable={current()}
        onSubmitEditing={() => {void load(false);}}
        returnKeyType="search"
        autoCapitalize="none" autoCorrect={false}
        placeholder="Ürün adı, SKU veya barkod"
        placeholderTextColor={palette.muted} style={styles.input}/>
      <Pressable testID="internal-terminal-search-submit"
        accessibilityRole="button" disabled={!canSearch}
        accessibilityState={{disabled: !canSearch}}
        onPress={() => {void load(false);}}
        style={[styles.button, !canSearch && styles.disabled]}>
        <Text style={styles.buttonLabel}>{busy ? 'Aranıyor…' : 'Dahili ürünleri ara'}</Text>
      </Pressable>
      {!!message ? (
        <Text testID="internal-terminal-search-notice"
          accessibilityLiveRegion="polite" style={styles.notice}>{message}</Text>
      ) : null}
      {visiblePage.loaded && visiblePage.query === query && rows.length === 0 ? (
        <Text testID="internal-terminal-search-empty" style={styles.hint}>
          Etkin ürün kimliği bulunamadı.
        </Text>
      ) : null}
      {rows.length > 0 ? (
        <InternalCatalogResultPicker
          key={visiblePage.page + ':' + visiblePage.query}
          palette={palette} products={rows} serverQuery={visiblePage.query}/>
      ) : null}
      {canMore ? (
        <Pressable testID="internal-terminal-search-more"
          accessibilityRole="button" onPress={() => {void load(true);}}
          style={styles.button}>
          <Text style={styles.buttonLabel}>Sonraki ürün kimliklerini getir</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
