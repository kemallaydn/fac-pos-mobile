import React, {useEffect, useMemo, useRef, useState} from 'react';
import InternalProductMutationPanel from './InternalProductMutationPanel';
import InternalPriceDraftPanel from './InternalPriceDraftPanel';
import InternalCategoryProposalPanel from './InternalCategoryProposalPanel';
import {currentCategoryReviewNative, createRuntimeCategoryReviewOperator} from './createRuntimeCategoryReviewOperator';
import InternalProductCategoryProposalPanel from './InternalProductCategoryProposalPanel';
import InternalStockObservationPanel from './InternalStockObservationPanel';
import InternalStockObservationCreatePanel from './InternalStockObservationCreatePanel';
import InternalUnitProposalPanel from './InternalUnitProposalPanel';
import InternalUnitConversionProposalPanel from './InternalUnitConversionProposalPanel';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, isValidCatalogSearchText, PosApiFailure, type InternalProductListItem,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string;
}>;
type Scope = Readonly<{
  bearer: string; expiresAt: string; userId: string;
  merchantId: string; storeId: string; baseUrl: string; role: string;
  context: PosSessionSnapshot['context'];
  session: PosSessionSnapshot;
}>;
type Page = Readonly<{
  scope: Scope; query: string; loaded: boolean; page: number;
  hasNext: boolean; products: readonly InternalProductListItem[];
}>;

function empty(scope: Scope): Page {
  return {scope, query: '', loaded: false, page: 0, hasNext: false, products: []};
}

/** Voluntary administrative read-only identities; never trusted price/stock. */
export default function InternalCatalogListPanel({
  palette, baseUrl, session, merchantId, storeId,
}: Props) {
  const merchant = session.context.merchants.find(m => m.id === merchantId);
  const role = merchant?.role ?? 'UNKNOWN';
  const categoryReviewNative = role === 'OWNER' && sessionHasValidScope(session) &&
    merchant?.stores.some(store => store.id === storeId) ? currentCategoryReviewNative() : undefined;
  const categoryReviewRuntime = useMemo(() => categoryReviewNative === undefined ? undefined :
    createRuntimeCategoryReviewOperator(categoryReviewNative), [categoryReviewNative]);
  const next: Scope = {
    bearer: session.accessToken, expiresAt: session.accessTokenExpiresAt,
    userId: session.user.id, merchantId, storeId, baseUrl, role,
    context: session.context, session,
  };
  const scopeRef = useRef<Scope>(next);
  const previous = scopeRef.current;
  if (previous.bearer !== next.bearer || previous.expiresAt !== next.expiresAt ||
      previous.userId !== next.userId || previous.merchantId !== next.merchantId ||
      previous.storeId !== next.storeId || previous.baseUrl !== next.baseUrl ||
      previous.role !== next.role || previous.context !== next.context ||
      previous.session !== next.session) {
    scopeRef.current = next;
  }
  const bound = scopeRef.current;
  const [view, setView] = useState<Page>(() => empty(bound));
  const [notice, setNotice] = useState<Readonly<{scope: Scope; text: string}> | null>(null);
  const [busy, setBusy] = useState(false);
  const [searchText, setSearchText] = useState('');
  const searchRef = useRef('');
  const [selection, setSelection] = useState<Readonly<{scope: Scope; productId: string}> | null>(null);
  const [priceSelection, setPriceSelection] = useState<Readonly<{scope: Scope; productId: string}> | null>(null);
  const [categorySelection, setCategorySelection] = useState<Readonly<{scope: Scope; productId: string}> | null>(null);
  const [stockSelection, setStockSelection] = useState<Readonly<{scope: Scope; productId: string}> | null>(null);
  const generation = useRef(0);
  const actionEpoch = useRef(0);
  const searchInputEpoch = useRef(0);
  const renderedSearchInput = searchInputEpoch.current;
  const renderedGeneration = generation.current;
  const renderedAction = actionEpoch.current;
  const pending = useRef(false);
  const allowed = () => {
    const currentMerchant = session.context.merchants.find(m => m.id === merchantId);
    return sessionHasValidScope(session) &&
      (currentMerchant?.role === 'OWNER' || currentMerchant?.role === 'MANAGER') &&
      currentMerchant.stores.some(store => store.id === storeId);
  };
  const isCurrent = () => AppState.currentState === 'active' &&
    scopeRef.current === bound && allowed() &&
    session.accessToken === bound.bearer && session.user.id === bound.userId &&
    session.accessTokenExpiresAt === bound.expiresAt &&
    session.context.merchants.find(m => m.id === merchantId)?.role === bound.role;

  useEffect(() => {
    generation.current++;
    actionEpoch.current++;
    pending.current = false;
    setView(empty(scopeRef.current));
    setBusy(false);
    setNotice(null);
    setSelection(null);
    setPriceSelection(null);
    setCategorySelection(null);
    setStockSelection(null);
    searchRef.current = '';
    setSearchText('');
  }, [session, session.accessToken, session.accessTokenExpiresAt, session.context,
      session.user.id, baseUrl, merchantId, storeId, role]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      scopeRef.current = {...scopeRef.current};
      generation.current++;
      actionEpoch.current++;
      pending.current = false;
      setView(empty(scopeRef.current));
      setBusy(false);
      setNotice(null);
      setSelection(null);
      setPriceSelection(null);
      setCategorySelection(null);
      setStockSelection(null);
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => () => {
    generation.current++;
    actionEpoch.current++;
    scopeRef.current = {...scopeRef.current};
  }, []);

  if (!allowed()) return null;
  const page = view.scope === bound ? view : empty(bound);
  const visibleNotice = notice?.scope === bound ? notice.text : '';
  const validSearch = isValidCatalogSearchText(searchText);
  const refreshDisabled = busy || !validSearch;
  const hasNext = page.loaded && page.hasNext && page.page < 1000;
  const canUsePage = () => isCurrent() && !busy && !pending.current &&
    renderedGeneration === generation.current && page.loaded &&
    page.query === searchRef.current.trim();
  const styles = StyleSheet.create({
    card: {backgroundColor: palette.surface, borderColor: palette.border,
      borderWidth: 1, borderRadius: 16, padding: space.lg, marginTop: space.lg},
    title: {color: palette.ink, fontSize: 18, fontWeight: '800'},
    hint: {color: palette.muted, fontSize: 14, marginTop: space.sm, lineHeight: 22},
    button: {minHeight: layoutTokens.minTouchTarget, borderRadius: 10,
      backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: palette.border,
      justifyContent: 'center', alignItems: 'center', marginTop: space.md,
      paddingHorizontal: space.lg},
    buttonLabel: {color: palette.ink, fontWeight: '800', fontSize: 15},
    disabled: {opacity: 0.45},
    item: {borderTopWidth: 1, borderTopColor: palette.border,
      paddingVertical: space.md, marginTop: space.sm},
    itemTitle: {fontSize: 16, fontWeight: '700', color: palette.ink},
    barcode: {fontSize: 13, marginTop: space.xs, color: palette.muted, lineHeight: 20},
    notice: {color: palette.caution, lineHeight: 20, marginTop: space.md},
    searchInput: {color: palette.ink, backgroundColor: palette.surfaceAlt,
      borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      minHeight: layoutTokens.minTouchTarget, paddingHorizontal: space.md,
      fontSize: 16, marginTop: space.md},
  });

  const describe = (error: unknown): string => {
    if (!(error instanceof PosApiFailure)) return 'Ürün listesi alınamadı.';
    if (error.kind === 'UNAUTHORIZED') return 'Oturum sona erdi. Yeniden giriş yap.';
    if (error.kind === 'FORBIDDEN') return 'Bu mağazanın ürün yönetimine yetkin yok.';
    if (error.kind === 'HTTP_ERROR' && error.status === 404) {
      return 'Dahili ürün yönetimi bu sunucuda açık değil.';
    }
    if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE') {
      return 'Bağlantı yok. Görünen liste eski olabilir; manuel yenile.';
    }
    if (error.kind === 'INVALID_RESPONSE') {
      return 'Sunucu ürün listesi doğrulanamadı. Yeniden yükle.';
    }
    return 'Ürün listesi açılamadı.';
  };

  function resetSearch(value: string) {
    searchRef.current = value;
    setSearchText(value);
    generation.current++;
    pending.current = false;
    setBusy(false);
    setView(empty(bound));
    setNotice(null);
    setSelection(null);
    setPriceSelection(null);
    setCategorySelection(null);
    setStockSelection(null);
  }

  function clearSearch() {
    if (!isCurrent() || renderedSearchInput !== searchInputEpoch.current ||
        renderedGeneration !== generation.current || renderedAction !== actionEpoch.current ||
        !searchText || searchRef.current !== searchText) return;
    // Explicit clear retires retained native input/submit events, unlike an
    // ordinary edit which must still allow scanner text and Enter in one batch.
    searchInputEpoch.current++;
    actionEpoch.current++;
    resetSearch('');
  }

  async function load(more: boolean) {
    if (!isCurrent() || busy || pending.current || !isValidCatalogSearchText(searchRef.current) ||
        renderedAction !== actionEpoch.current ||
        (more && (!hasNext || !canUsePage()))) return;
    // Page zero may consume the latest text before React renders the input
    // update (scanner/Enter). Pagination must use its admitted page snapshot.
    const requestedQuery = more ? page.query : searchRef.current.trim();
    const requestedPage = more ? page.page + 1 : 0;
    actionEpoch.current++;
    const epoch = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    if (!more) {
      setView(empty(bound));
      setSelection(null);
      setPriceSelection(null);
      setCategorySelection(null);
      setStockSelection(null);
    }
    try {
      const response = await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .listInternalProducts({
          accessToken: session.accessToken, merchantId, storeId,
          page: requestedPage, limit: 20,
          ...(requestedQuery ? {query: requestedQuery} : {}),
        });
      if (epoch !== generation.current || !isCurrent()) return;
      // No duplicated or shifted product / barcode page may append.
      const prior = more ? page.products : [];
      const ids = new Set(prior.map(item => item.id.toLowerCase()));
      const skus = new Set(prior.map(item => item.sku));
      const barcodes = new Set(prior.flatMap(item => item.barcodes));
      for (const row of response.products) {
        if (ids.has(row.id.toLowerCase()) || skus.has(row.sku) ||
            row.barcodes.some(barcode => barcodes.has(barcode))) {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        ids.add(row.id.toLowerCase());
        skus.add(row.sku);
        row.barcodes.forEach(barcode => barcodes.add(barcode));
      }
      setView({
        scope: bound, query: requestedQuery, loaded: true, page: requestedPage,
        hasNext: response.hasNext, products: [...prior, ...response.products],
      });
    } catch (error) {
      if (epoch !== generation.current || !isCurrent()) return;
      const unsafe = error instanceof PosApiFailure &&
        (error.kind === 'UNAUTHORIZED' || error.kind === 'FORBIDDEN' ||
          error.kind === 'INVALID_RESPONSE');
      if (unsafe || !more) setView(empty(bound));
      setNotice({scope: bound, text: describe(error)});
    } finally {
      if (epoch === generation.current && isCurrent()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <View testID="internal-catalog-list" style={styles.card}>
      <Text style={styles.title}>Dahili ürünler</Text>
      <Text style={styles.hint}>
        Yalnızca yetkili yönetici. Ürün adı, SKU ve barkod kimliği listelenir;
        güncel fiyat, stok, vergi ve satış onayı içermez.
      </Text>
      <TextInput testID="internal-catalog-search" style={styles.searchInput}
        accessibilityLabel="Dahili ürün SKU, açıklama veya tam barkod araması"
        placeholder="Ürün adı, SKU veya tam barkod" placeholderTextColor={palette.muted}
        autoCapitalize="none" autoCorrect={false} maxLength={64}
        returnKeyType="search"
        onSubmitEditing={() => {void load(false);}}
        value={searchText} onChangeText={value => {
          if (!isCurrent() || renderedSearchInput !== searchInputEpoch.current ||
              value === searchRef.current) return;
          resetSearch(value);
        }}/>
      {searchText.length > 0 ? (
        <Pressable testID="internal-catalog-search-clear" accessibilityRole="button"
          accessibilityLabel="Dahili ürün aramasını temizle"
          accessibilityHint="Aramayı ve mevcut sonuçları temizler, yeni sorgu başlatmaz"
          onPress={clearSearch} style={styles.button}>
          <Text style={styles.buttonLabel}>Aramayı temizle</Text>
        </Pressable>
      ) : null}
      {!validSearch && (
        <Text testID="internal-catalog-search-error" accessibilityLiveRegion="polite"
          style={styles.notice}>
          Geçersiz karakterleri sil ve en fazla 64 karakter kullan.
        </Text>
      )}
      <Pressable testID="internal-catalog-refresh" accessibilityRole="button"
        accessibilityLabel="Dahili ürün listesini yenile"
        accessibilityState={{disabled: refreshDisabled}} disabled={refreshDisabled}
        onPress={() => {void load(false);}}
        style={[styles.button, refreshDisabled && styles.disabled]}>
        <Text style={styles.buttonLabel}>{busy ? 'Yükleniyor…' : 'Ürünleri görüntüle / yenile'}</Text>
      </Pressable>
      {page.loaded ? (
        <Text testID="internal-catalog-loaded-count" accessibilityLiveRegion="polite"
          style={styles.hint}>
          {page.products.length + ' yüklenen ürün' + (hasNext ? ' · Daha fazla sayfa var' : '')}
        </Text>
      ) : null}
      {page.loaded && page.products.length === 0 ? (
        <Text testID="internal-catalog-empty" style={styles.hint}>
          {page.query ? 'Aramana uygun aktif dahili ürün bulunamadı.' :
            'Bu işletmede aktif dahili ürün bulunamadı.'}
        </Text>
      ) : null}
      {page.products.map(item => (
        <View key={item.id} testID={'internal-catalog-item-' + item.id}
          style={styles.item}>
          <Text style={styles.itemTitle}>{item.description} · {item.sku}</Text>
          <Text style={styles.barcode}>
            Barkod: {item.barcodes.slice(0, 3).join(' · ')}
            {item.barcodes.length > 3 ? ' (+' + (item.barcodes.length - 3) + ')' : ''}
          </Text>
          <Pressable testID={'internal-catalog-manage-' + item.id}
            accessibilityRole="button"
            accessibilityLabel={item.sku + ' ürününü düzenle veya pasife al'}
            accessibilityState={{disabled: busy}} disabled={busy}
            style={[styles.button, busy && styles.disabled]}
            onPress={() => {
              if (!canUsePage()) return;
              setSelection({scope: bound, productId: item.id});
              setPriceSelection(null);
              setCategorySelection(null);
              setStockSelection(null);
              setNotice(null);
            }}>
            <Text style={styles.buttonLabel}>Ürünü yönet</Text>
          </Pressable>
          <Pressable testID={'internal-catalog-price-draft-' + item.id}
            accessibilityRole="button"
            accessibilityLabel={item.sku + ' ürünü için onaysız taslak fiyat yönetimi'}
            accessibilityState={{disabled: busy}} disabled={busy}
            style={[styles.button, busy && styles.disabled]}
            onPress={() => {
              if (!canUsePage()) return;
              setPriceSelection({scope: bound, productId: item.id});
              setSelection(null);
              setCategorySelection(null);
              setStockSelection(null);
              setNotice(null);
            }}>
            <Text style={styles.buttonLabel}>ONAYSIZ fiyat taslağı</Text>
          </Pressable>
          <Pressable testID={'internal-catalog-category-propose-' + item.id}
            accessibilityRole="button"
            accessibilityLabel={item.sku + ' için ONAYSIZ kategori ilişkisi öner'}
            accessibilityState={{disabled: busy}} disabled={busy}
            style={[styles.button, busy && styles.disabled]}
            onPress={() => {
              if (!canUsePage()) return;
              setCategorySelection({scope: bound, productId: item.id});
              setSelection(null);
              setPriceSelection(null);
              setNotice(null);
            }}>
            <Text style={styles.buttonLabel}>ONAYSIZ kategori eşleştirme öner</Text>
          </Pressable>
          <Pressable testID={'internal-catalog-stock-count-propose-' + item.id}
            accessibilityRole="button"
            accessibilityLabel={item.sku + ' için ONAYSIZ sayım gözlemi öner'}
            accessibilityState={{disabled: busy}} disabled={busy}
            style={[styles.button, busy && styles.disabled]}
            onPress={() => {
              if (!canUsePage()) return;
              setStockSelection({scope: bound, productId: item.id});
              setSelection(null);
              setPriceSelection(null);
              setCategorySelection(null);
              setNotice(null);
            }}>
            <Text style={styles.buttonLabel}>ONAYSIZ sayım gözlemi öner</Text>
          </Pressable>
        </View>
      ))}
      {hasNext ? (
        <Pressable testID="internal-catalog-more" accessibilityRole="button"
          accessibilityLabel="Sonraki dahili ürün sayfasını yükle"
          accessibilityState={{disabled: busy}} disabled={busy}
          onPress={() => {void load(true);}}
          style={[styles.button, busy && styles.disabled]}>
          <Text style={styles.buttonLabel}>Daha fazla ürün</Text>
        </Pressable>
      ) : null}
      {selection?.scope === bound &&
       page.products.some(item => item.id === selection.productId) ? (
        <InternalProductMutationPanel
          key={'edit:' + bound.userId + ':' + bound.merchantId + ':' + bound.storeId + ':' + selection.productId}
          palette={palette} baseUrl={baseUrl} session={session}
          merchantId={merchantId} storeId={storeId}
          productId={selection.productId}
          knownBarcodes={page.products.find(item => item.id === selection.productId)?.barcodes}
          onCancel={() => {
            if (isCurrent()) setSelection(current => current === selection ? null : current);
          }}
          onApplied={action => {
            if (!isCurrent()) return;
            // Confirmed mutation invalidates any outstanding read snapshot.
            generation.current++;
            actionEpoch.current++;
            pending.current = false;
            setBusy(false);
            setSelection(null);
            setPriceSelection(null);
            setCategorySelection(null);
            setStockSelection(null);
            setView(empty(bound));
            setNotice({scope:bound,text: action === 'disable'
              ? 'Ürün pasife alındı. Güncel ürün listesini yenile.'
              : action === 'barcode'
                ? 'Ek barkod eklendi. Güncel ürün listesini yenile.'
                : 'Ürün açıklaması güncellendi. Güncel listeyi yenile.'});
          }}
        />
      ) : null}
      {priceSelection?.scope === bound &&
       page.products.some(item => item.id === priceSelection.productId) ? (
        <InternalPriceDraftPanel
          key={'price:' + bound.userId + ':' + bound.merchantId + ':' + bound.storeId + ':' + priceSelection.productId}
          palette={palette} baseUrl={baseUrl} session={session}
          merchantId={merchantId} storeId={storeId}
          productId={priceSelection.productId}
          onCancel={() => {
            if (isCurrent()) setPriceSelection(current => current === priceSelection ? null : current);
          }}
        />
      ) : null}
      {categorySelection?.scope === bound &&
       page.products.some(item => item.id === categorySelection.productId) ? (
        <InternalProductCategoryProposalPanel
          key={'category:' + bound.userId + ':' + bound.merchantId + ':' +
            bound.storeId + ':' + categorySelection.productId}
          palette={palette} baseUrl={baseUrl} session={session}
          merchantId={merchantId} storeId={storeId}
          productId={categorySelection.productId}
          onCancel={() => {
            if (isCurrent()) setCategorySelection(current => current === categorySelection ? null : current);
          }}
        />
      ) : null}
      {stockSelection?.scope === bound &&
       page.products.some(item => item.id === stockSelection.productId) ? (
        <InternalStockObservationCreatePanel
          key={'stock:' + bound.userId + ':' + bound.merchantId + ':' +
            bound.storeId + ':' + stockSelection.productId}
          palette={palette} baseUrl={baseUrl} session={session}
          merchantId={merchantId} storeId={storeId}
          productId={stockSelection.productId}
          onCancel={() => {
            if (!isCurrent()) return;
            setStockSelection(current => current === stockSelection ? null : current);
          }}
        />
      ) : null}
      <InternalCategoryProposalPanel
        palette={palette} baseUrl={baseUrl} session={session}
        merchantId={merchantId} storeId={storeId} categoryReviewRuntime={categoryReviewRuntime}/>
      <InternalStockObservationPanel
        palette={palette} baseUrl={baseUrl} session={session}
        merchantId={merchantId} storeId={storeId}/>
      <InternalUnitProposalPanel
        palette={palette} baseUrl={baseUrl} session={session}
        merchantId={merchantId} storeId={storeId}/>
      <InternalUnitConversionProposalPanel
        palette={palette} baseUrl={baseUrl} session={session}
        merchantId={merchantId} storeId={storeId}/>
      {visibleNotice ? (
        <Text testID="internal-catalog-notice" accessibilityLiveRegion="polite"
          style={styles.notice}>{visibleNotice}</Text>
      ) : null}
    </View>
  );
}
