import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, isValidCatalogSearchText, PosApiFailure, type InternalCategoryProposalProductIdentity,
  type InternalUnverifiedCategory,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string;
  category: InternalUnverifiedCategory;
}>;
type Scope = Readonly<{
  session: PosSessionSnapshot; context: PosSessionSnapshot['context'];
  bearer: string; expiresAt: string; userId: string; role: string;
  merchantId: string; storeId: string; categoryId: string; baseUrl: string;
}>;
type Page = Readonly<{
  scope: Scope; loaded: boolean; page: number; hasNext: boolean;
  products: readonly InternalCategoryProposalProductIdentity[];
}>;
type Notice = Readonly<{scope: Scope; message: string}>;
const empty = (scope: Scope): Page => ({
  scope, loaded: false, page: 0, hasNext: false, products: [],
});
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function describe(error: unknown): string {
  if (!(error instanceof PosApiFailure)) return 'Öneriye bağlı ürünler alınamadı.';
  if (error.kind === 'UNAUTHORIZED') return 'Oturum sona erdi. Yeniden giriş yap.';
  if (error.kind === 'FORBIDDEN') return 'Kategori önerisi ürünlerini görme yetkin yok.';
  if (error.kind === 'HTTP_ERROR' && error.status === 404) {
    return 'Kategori önerisi bulunamadı veya özellik kapalı.';
  }
  if (error.kind === 'INVALID_RESPONSE') return 'Öneriye bağlı ürünler doğrulanamadı.';
  if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE') {
    return 'Bağlantı yok. Ürün kimliklerini manuel yeniden yükle.';
  }
  return 'Öneriye bağlı ürünler alınamadı.';
}

/** Manager-only historical category proposal links; NEVER published cashier taxonomy. */
export default function InternalCategoryProposalProductPanel({
  palette, baseUrl, session, merchantId, storeId, category,
}: Props) {
  const role = session.context.merchants.find(m => same(m.id, merchantId))?.role ?? '';
  const categoryId = category.id;
  const proposed: Scope = {
    session, context: session.context, bearer: session.accessToken,
    expiresAt: session.accessTokenExpiresAt, userId: session.user.id,
    role, merchantId, storeId, categoryId, baseUrl,
  };
  const scopeRef = useRef<Scope>(proposed);
  const old = scopeRef.current;
  if (old.session !== proposed.session || old.context !== proposed.context ||
      old.bearer !== proposed.bearer || old.expiresAt !== proposed.expiresAt ||
      old.userId !== proposed.userId || old.role !== proposed.role ||
      old.merchantId !== proposed.merchantId || old.storeId !== proposed.storeId ||
      old.categoryId !== proposed.categoryId || old.baseUrl !== proposed.baseUrl) {
    scopeRef.current = proposed;
  }
  const bound = scopeRef.current;
  const [snapshot, setSnapshot] = useState<Page>(() => empty(bound));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [filter, setFilter] = useState<Readonly<{scope: Scope; text: string}> | null>(null);
  const generation = useRef(0);
  const pending = useRef(false);
  const mounted = useRef(true);
  const renderedGeneration = generation.current;

  const allowed = () => {
    const merchant = session.context.merchants.find(m => same(m.id, merchantId));
    return sessionHasValidScope(session) && same(session.context.userId, session.user.id) &&
      (merchant?.role === 'OWNER' || merchant?.role === 'MANAGER') &&
      merchant.stores.some(item => same(item.id, storeId)) &&
      same(category.merchantId, merchantId) &&
      category.status === 'PROPOSED_UNVERIFIED' &&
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
    generation.current++;
    pending.current = false;
    setSnapshot(empty(scopeRef.current));
    setFilter(null);
    setBusy(false);
    setNotice(null);
  };
  useEffect(() => {
    reset();
  }, [session, session.context, session.user.id,
    session.accessToken, session.accessTokenExpiresAt,
    merchantId, storeId, categoryId, role, baseUrl]);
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
      // Replacing the scope reference and setting mounted=false already retire
      // every pending response. No render generation is read in this cleanup.
      scopeRef.current = {...scopeRef.current};
    };
  }, []);

  if (!allowed()) return null;
  const page = snapshot.scope === bound ? snapshot : empty(bound);
  const message = notice?.scope === bound ? notice.message : '';
  const canMore = page.loaded && page.hasNext && page.page < 1000;
  const filterText = filter?.scope === bound ? filter.text : '';
  const filterValid = isValidCatalogSearchText(filterText);
  const needle = filterValid ? filterText.trim() : '';
  const nameNeedle = needle.toLocaleLowerCase('tr-TR');
  const skuNeedle = needle.toLowerCase();
  const displayed = !filterValid ? [] : !needle ? page.products :
    page.products.filter(item =>
      item.description.toLocaleLowerCase('tr-TR').includes(nameNeedle) ||
      item.sku.toLowerCase().includes(skuNeedle));

  function editFilter(text: string) {
    if (!current() || busy || pending.current || !page.loaded ||
        renderedGeneration !== generation.current) return;
    setFilter({scope: bound, text});
  }

  async function load(more: boolean) {
    if (!current() || busy || pending.current || renderedGeneration !== generation.current ||
        (more && !canMore)) return;
    const requestedPage = more ? page.page + 1 : 0;
    const ticket = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    if (!more) {
      setSnapshot(empty(bound));
      setFilter(null);
    }
    try {
      const result = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).listInternalCategoryProposalProducts({
        accessToken: bound.bearer, merchantId, storeId,
        categoryId, page: requestedPage, limit: 20,
      });
      if (ticket !== generation.current || !current()) return;
      if (!same(result.merchantId, merchantId) ||
          !same(result.storeId, storeId) ||
          !same(result.categoryId, categoryId) ||
          result.status !== 'PROPOSED_UNVERIFIED' ||
          result.page !== requestedPage || result.limit !== 20 ||
          result.products.length > 20 ||
          (result.hasNext && result.products.length !== 20)) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      const prior = more ? page.products : [];
      const products = new Set(prior.map(item => item.productId.toLowerCase()));
      const proposals = new Set(prior.map(item => item.proposalId.toLowerCase()));
      for (const item of result.products) {
        if (item.status !== 'PROPOSED_UNVERIFIED' ||
            products.has(item.productId.toLowerCase()) ||
            proposals.has(item.proposalId.toLowerCase())) {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        products.add(item.productId.toLowerCase());
        proposals.add(item.proposalId.toLowerCase());
      }
      setSnapshot({scope: bound, loaded: true, page: requestedPage,
        hasNext: result.hasNext, products: [...prior, ...result.products]});
    } catch (error) {
      if (ticket !== generation.current || !current()) return;
      setSnapshot(empty(bound));
      setFilter(null);
      setNotice({scope: bound, message: describe(error)});
    } finally {
      if (ticket === generation.current && current()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  const styles = StyleSheet.create({
    card: {backgroundColor: palette.surface, borderColor: palette.border,
      borderWidth: 1, borderRadius: 12, padding: space.md, marginTop: space.md},
    heading: {color: palette.ink, fontSize: 16, fontWeight: '800'},
    hint: {color: palette.muted, fontSize: 14, marginTop: space.sm, lineHeight: 21},
    row: {borderColor: palette.border, borderTopWidth: 1,
      marginTop: space.md, paddingVertical: space.sm},
    name: {color: palette.ink, fontSize: 15, fontWeight: '700'},
    filter: {color: palette.ink, backgroundColor: palette.surfaceAlt,
      borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      minHeight: layoutTokens.minTouchTarget, paddingHorizontal: space.md,
      fontSize: 16, marginTop: space.md},
    button: {backgroundColor: palette.surfaceAlt, borderColor: palette.border,
      borderRadius: 10, borderWidth: 1, minHeight: layoutTokens.minTouchTarget,
      alignItems: 'center', justifyContent: 'center',
      paddingHorizontal: space.md, marginTop: space.md},
    buttonText: {color: palette.ink, fontSize: 15, fontWeight: '700'},
    disabled: {opacity: 0.45},
    warning: {color: palette.caution, fontSize: 14, marginTop: space.md},
  });
  return (
    <View testID="internal-category-proposal-products-panel" style={styles.card}>
      <Text style={styles.heading}>
        ONAYSIZ kategoride önerilen ürün kimlikleri: {category.displayName}
      </Text>
      <Text style={styles.hint}>
        Sadece yönetici incelemesi. Ürünler, kategori ve satış fiyatları ONAYLI
        değildir. Bu liste sepete ekleme veya ödeme başlatmaz.
      </Text>
      <Pressable testID="internal-category-proposal-products-refresh"
        accessibilityRole="button"
        accessibilityLabel="ONAYSIZ kategoriye bağlı aktif ürün kimliklerini görüntüle"
        accessibilityState={{disabled: busy}} disabled={busy}
        style={[styles.button, busy && styles.disabled]}
        onPress={() => {void load(false);}}>
        <Text style={styles.buttonText}>{busy ? 'Yükleniyor…' : 'Ürün kimliklerini getir / yenile'}</Text>
      </Pressable>
      {page.loaded && page.products.length === 0 ? (
        <Text testID="internal-category-proposal-products-empty" style={styles.hint}>
          Bu ONAYSIZ kategoriye bağlı aktif ürün kimliği bulunamadı.
        </Text>
      ) : null}
      {page.loaded && page.products.length > 0 ? (
        <>
          <TextInput testID="internal-category-proposal-products-filter"
            accessibilityLabel="Yüklenen ürünlerde ad veya SKU ara"
            placeholder="Yüklenen ürünlerde ara" placeholderTextColor={palette.muted}
            value={filterText} onChangeText={editFilter} maxLength={64}
            autoCorrect={false} autoCapitalize="none" editable={!busy}
            style={styles.filter}/>
          <Text testID="internal-category-proposal-products-count"
            accessibilityLiveRegion="polite" style={styles.hint}>
            {displayed.length + ' / ' + page.products.length + ' yüklenen ürün'}
          </Text>
          {canMore ? (
            <Text style={styles.hint}>Arama yalnızca yüklenen ürünleri kapsar. Diğer sayfaları manuel getir.</Text>
          ) : null}
          {!filterValid ? (
            <Text testID="internal-category-proposal-products-invalid-filter"
              accessibilityLiveRegion="polite" style={styles.warning}>Geçersiz arama metni.</Text>
          ) : displayed.length === 0 ? (
            <Text testID="internal-category-proposal-products-no-match" style={styles.hint}>
              Yüklenen ürünlerde eşleşme yok.
            </Text>
          ) : null}
        </>
      ) : null}
      {displayed.map(item => (
        <View key={item.proposalId}
          testID={'internal-category-proposal-products-item-' + item.productId}
          style={styles.row}>
          <Text style={styles.name}>{item.description}</Text>
          <Text style={styles.hint}>SKU: {item.sku}</Text>
          <Text style={styles.hint}>Ürün ID: {item.productId}</Text>
          <Text style={styles.hint}>Öneri kaynak mağaza: {item.originStoreId}</Text>
          <Text style={styles.hint}>ONAYSIZ eşleştirme. Satışa eklenmez.</Text>
        </View>
      ))}
      {canMore ? (
        <Pressable testID="internal-category-proposal-products-more"
          accessibilityRole="button" accessibilityLabel="Sonraki onaysız bağlı ürün sayfası"
          accessibilityState={{disabled: busy}} disabled={busy}
          style={[styles.button, busy && styles.disabled]}
          onPress={() => {void load(true);}}>
          <Text style={styles.buttonText}>Daha fazla bağlı ürün</Text>
        </Pressable>
      ) : null}
      {message ? (
        <Text testID="internal-category-proposal-products-notice"
          accessibilityLiveRegion="polite" style={styles.warning}>{message}</Text>
      ) : null}
    </View>
  );
}
