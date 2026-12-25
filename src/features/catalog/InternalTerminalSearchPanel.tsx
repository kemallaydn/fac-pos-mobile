import React, {useEffect, useRef, useState} from 'react';
import InternalCatalogResultPicker from './InternalCatalogResultPicker';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, isValidInternalCatalogSearchQuery, PosApiFailure,
  type CatalogIdentityItem, type InternalProductListItem,
} from '../../infrastructure/http/PosApiClient';
import {
  sessionHasValidScope, type PosSessionSnapshot, type PosStoreSelection,
} from '../session/posSessionModel';
import {resolveVerifiedTerminalStore} from '../terminal/terminalScopeModel';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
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
  searchEpoch: number; page: number; hasNext: boolean;
  products: readonly InternalProductListItem[];
  match?: CatalogIdentityItem;
}>;
const empty = (scope: Scope): Page => ({
  scope, query: '', loaded: false, searchEpoch: 0, page: 0, hasNext: false, products: [],
});
const validQuery = isValidInternalCatalogSearchQuery;
const BARCODE = /^[A-Za-z0-9._-]{1,64}$/;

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
  const [mode, setMode] = useState({exact: false});
  const liveMode = useRef(mode);
  const editIntent = useRef<number | null>(null);
  const [query, setQuery] = useState('');
  const queryRef = useRef('');
  const intentRef = useRef(0);
  const renderedIntent = intentRef.current;
  const latestRenderedIntent = useRef(renderedIntent);
  latestRenderedIntent.current = renderedIntent;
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
  const current = () => scopeRef.current === scope && liveMode.current === mode && allowed() &&
    AppState.currentState === 'active';
  const reset = () => {
    editIntent.current = null;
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
    liveMode.current = {exact: false};
    setMode(liveMode.current);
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

  function switchMode(prefill = '') {
    if (!current() || renderedIntent !== intentRef.current) return;
    liveMode.current = {exact: !mode.exact};
    setMode(liveMode.current);
    reset();
    if (prefill) {
      queryRef.current = prefill;
      setQuery(prefill);
    }
  }

  function edit(value: string) {
    if (!current() || latestRenderedIntent.current !== renderedIntent ||
        (renderedIntent !== intentRef.current && editIntent.current !== renderedIntent)) return;
    editIntent.current = renderedIntent;
    generation.current++;
    intentRef.current++;
    pending.current = false;
    queryRef.current = value;
    setQuery(value);
    setPage(empty(scope));
    setNotice(null);
    setBusy(false);
  }

  const canSearch = current() && (mode.exact ? BARCODE.test(query) : validQuery(query)) &&
    !busy && !pending.current;
  const canClear = current() && (query.length > 0 || busy || visiblePage.loaded ||
    notice?.scope === scope);
  function clearSearch() {
    // Clear is local only. Consume the current action before invalidating any
    // in-flight response and retained keyboard callbacks. Keep the search mode.
    if (!canClear || !current() || renderedIntent !== intentRef.current) return;
    reset();
  }
  const canMore = !mode.exact && canSearch && visiblePage.loaded &&
    visiblePage.query === query && visiblePage.hasNext && visiblePage.page < 1000;

  function pickBarcode(productId: string, code: string) {
    if (mode.exact || !canSearch || pending.current || !visiblePage.loaded ||
        queryRef.current !== query || visiblePage.query !== query || !BARCODE.test(code) ||
        !visiblePage.products.some(item => item.id === productId &&
          item.barcodes.includes(code))) return;
    // Prefill only. A fresh action must authorize the exact, terminal-scoped GET.
    switchMode(code);
  }

  async function load(more: boolean, submittedText?: string) {
    if (!current() || pending.current || busy || (more && !canMore)) return;
    // A keyboard wedge can finish editing and submit within the same render.
    // Only the exact text from that edit can use its still-live input handler.
    const sameEdit = mode.exact && !more && editIntent.current === renderedIntent &&
      submittedText === queryRef.current;
    if (!sameEdit && (!canSearch || renderedIntent !== intentRef.current ||
        queryRef.current !== query)) return;
    const requested = queryRef.current;
    if (mode.exact && (!BARCODE.test(requested) ||
        (submittedText !== undefined && submittedText !== requested))) return;
    // Consume this render's action before starting the request. A delayed
    // native callback must not replay an earlier page after a newer success.
    editIntent.current = null;
    intentRef.current++;
    const requestedPage = more ? visiblePage.page + 1 : 0;
    const epoch = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    if (!more) setPage(empty(scope));
    try {
      const api = createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      });
      if (mode.exact) {
        const result = await api.lookupInternalCatalog({
          accessToken: session.accessToken, merchantId: store.merchantId,
          storeId: store.storeId, terminalId, barcode: requested,
        });
        if (generation.current !== epoch || !current() || queryRef.current !== requested) return;
        if (result.status === 'FOUND' && result.item?.barcode === requested) {
          setPage({...empty(scope), query: requested, loaded: true, match: result.item});
        } else if (result.status === 'NOT_FOUND' && result.item === null) {
          setPage({...empty(scope), query: requested, loaded: true});
        } else {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        return;
      }
      const response = await api.searchInternalCatalog({
        accessToken: session.accessToken, merchantId: store.merchantId,
        storeId: store.storeId, terminalId, query, page: requestedPage, limit: 20,
      });
      if (generation.current !== epoch || !current() || queryRef.current !== query) return;
      const previous = more ? visiblePage.products : [];
      const ids = new Set(previous.map(item => item.id.toLowerCase()));
      const skus = new Set(previous.map(item => item.sku));
      const codes = new Set(previous.flatMap(item => item.barcodes));
      for (const item of response.products) {
        if (ids.has(item.id.toLowerCase()) || skus.has(item.sku) || item.barcodes.some(b => codes.has(b))) {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        ids.add(item.id.toLowerCase());
        skus.add(item.sku);
        item.barcodes.forEach(b => codes.add(b));
      }
      setPage({scope, query, loaded: true,
        searchEpoch: more ? visiblePage.searchEpoch : epoch, page: requestedPage,
        hasNext: response.hasNext, products: [...previous, ...response.products]});
    } catch (error) {
      if (generation.current !== epoch || !current() || queryRef.current !== requested) return;
      setPage(empty(scope));
      setNotice({scope, text: describe(error), query: requested});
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
  const match = current() && mode.exact && visiblePage.query === query
    ? visiblePage.match : undefined;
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
      <Pressable testID="internal-terminal-exact-mode" accessibilityRole="switch"
        accessibilityLabel="Yalnızca tam barkodla ara"
        accessibilityState={{checked: mode.exact}}
        onPress={() => switchMode()} style={styles.button}>
        <Text style={styles.buttonLabel}>
          {mode.exact ? 'Tam barkod araması açık' : 'Tam barkodla ara'}
        </Text>
      </Pressable>
      <TextInput key={mode.exact ? 'barcode' : 'keyword'} testID="internal-terminal-search-input"
        accessibilityLabel={mode.exact ? 'Tam barkod' : 'Ürün adı, SKU veya barkod ara'}
        value={query} onChangeText={edit} maxLength={64}
        editable={current()}
        onSubmitEditing={event => {void load(false, event?.nativeEvent?.text);}}
        returnKeyType="search"
        autoCapitalize="none" autoCorrect={false}
        placeholder={mode.exact ? 'Barkodu okut veya yaz' : 'Ürün adı, SKU veya barkod'}
        placeholderTextColor={palette.muted} style={styles.input}/>
      <Pressable testID="internal-terminal-search-clear" accessibilityRole="button"
        accessibilityLabel="Aramayı ve sonuçları temizle"
        disabled={!canClear} accessibilityState={{disabled: !canClear}}
        onPress={clearSearch} style={[styles.button, !canClear && styles.disabled]}>
        <Text style={styles.buttonLabel}>Aramayı temizle</Text>
      </Pressable>
      {mode.exact && !!query && !BARCODE.test(query) ? (
        <Text style={styles.notice} accessibilityLiveRegion="polite">
          Barkodda yalnızca A-Z, a-z, rakam, nokta, tire ve alt çizgi kullanılabilir.
        </Text>
      ) : null}
      <Pressable testID="internal-terminal-search-submit"
        accessibilityRole="button" disabled={!canSearch}
        accessibilityState={{disabled: !canSearch}}
        onPress={() => {void load(false);}}
        style={[styles.button, !canSearch && styles.disabled]}>
        <Text style={styles.buttonLabel}>{busy ? 'Aranıyor…' :
          (mode.exact ? 'Barkodu sorgula' : 'Dahili ürünleri ara')}</Text>
      </Pressable>
      {!!message ? (
        <Text testID="internal-terminal-search-notice"
          accessibilityLiveRegion="polite" style={styles.notice}>{message}</Text>
      ) : null}
      {match ? (
        <View testID="internal-terminal-exact-result" style={styles.card}
          accessible accessibilityLiveRegion="polite">
          <Text style={styles.title}>{match.description}</Text>
          <Text style={styles.hint}>{'SKU: ' + match.stockCode}</Text>
          <Text selectable style={styles.hint}>{'Barkod: ' + match.barcode}</Text>
          <Text style={styles.hint}>Fiyat ve stok doğrulanmadı. Sepete eklenmedi.</Text>
        </View>
      ) : null}
      {current() && visiblePage.loaded && visiblePage.query === query &&
          !match && rows.length === 0 ? (
        <Text testID="internal-terminal-search-empty" style={styles.hint}>
          Etkin ürün kimliği bulunamadı.
        </Text>
      ) : null}
      {rows.length > 0 ? (
        <InternalCatalogResultPicker
          key={visiblePage.searchEpoch}
          palette={palette} products={rows} serverQuery={visiblePage.query}
          onPickBarcode={busy ? undefined : pickBarcode}/>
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
