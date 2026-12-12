import React, {useEffect, useRef, useState} from 'react';
import InternalCategoryProposalCreatePanel from './InternalCategoryProposalCreatePanel';
import InternalCategoryProposalProductPanel from './InternalCategoryProposalProductPanel';
import InternalCategoryOwnerReviewHistoryPanel from './InternalCategoryOwnerReviewHistoryPanel';
import InternalCategoryReviewSubmissionPanel, {type CategoryReviewOperatorRuntime} from './InternalCategoryReviewSubmissionPanel';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, isValidCatalogSearchText, PosApiFailure, type InternalUnverifiedCategory,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string;
  categoryReviewRuntime?: CategoryReviewOperatorRuntime;
}>;
type Scope = Readonly<{
  bearer: string; expiresAt: string; userId: string;
  merchantId: string; storeId: string; role: string; baseUrl: string;
  context: PosSessionSnapshot['context']; session: PosSessionSnapshot;
}>;
type CategoryState = Readonly<{
  scope: Scope; loaded: boolean; page: number; hasNext: boolean;
  categories: readonly InternalUnverifiedCategory[];
}>;
function empty(scope: Scope): CategoryState {
  return {scope, loaded: false, page: 0, hasNext: false, categories: []};
}

/** Merchant category PROPOSALS only; never an approved cashier taxonomy. */
export default function InternalCategoryProposalPanel({
  palette, baseUrl, session, merchantId, storeId, categoryReviewRuntime,
}: Props) {
  const merchant = session.context.merchants.find(m => m.id === merchantId);
  const role = merchant?.role ?? 'UNKNOWN';
  const next: Scope = {
    bearer: session.accessToken, expiresAt: session.accessTokenExpiresAt,
    userId: session.user.id, merchantId, storeId, role, baseUrl,
    context: session.context, session,
  };
  const scopeRef = useRef<Scope>(next);
  const previous = scopeRef.current;
  if (previous.bearer !== next.bearer || previous.expiresAt !== next.expiresAt ||
      previous.userId !== next.userId || previous.merchantId !== next.merchantId ||
      previous.storeId !== next.storeId || previous.role !== next.role ||
      previous.baseUrl !== next.baseUrl || previous.context !== next.context ||
      previous.session !== next.session) {
    scopeRef.current = next;
  }
  const bound = scopeRef.current;
  const [snapshot, setSnapshot] = useState<CategoryState>(() => empty(bound));
  const [notice, setNotice] = useState<Readonly<{scope: Scope; text: string}> | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<Readonly<{scope: Scope; text: string}> | null>(null);
  const filterRevision = useRef(0);
  const renderedFilterRevision = filterRevision.current;
  const [selected, setSelected] = useState<Readonly<{
    scope: Scope; categoryId: string;
  }> | null>(null);
  const generation = useRef(0);
  const pending = useRef(false);
  const renderedGeneration = generation.current;

  const allowed = () => {
    const current = session.context.merchants.find(m => m.id === merchantId);
    return sessionHasValidScope(session) &&
      (current?.role === 'OWNER' || current?.role === 'MANAGER') &&
      current.stores.some(store => store.id === storeId);
  };
  const isCurrent = () => scopeRef.current === bound && allowed() &&
    session.accessToken === bound.bearer &&
    session.accessTokenExpiresAt === bound.expiresAt &&
    session.user.id === bound.userId &&
    session.context.merchants.find(m => m.id === merchantId)?.role === bound.role;

  useEffect(() => {
    generation.current++;
    pending.current = false;
    setSnapshot(empty(scopeRef.current));
    setNotice(null);
    setBusy(false);
    setSelected(null);
    setFilter(null);
  }, [session, session.accessToken, session.accessTokenExpiresAt, session.context,
    session.user.id, baseUrl, merchantId, storeId, role]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      scopeRef.current = {...scopeRef.current};
      generation.current++;
      pending.current = false;
      setSnapshot(empty(scopeRef.current));
      setNotice(null);
      setBusy(false);
      setSelected(null);
      setFilter(null);
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => () => {
    scopeRef.current = {...scopeRef.current};
    generation.current++;
  }, []);

  if (!allowed()) return null;
  const view = snapshot.scope === bound ? snapshot : empty(bound);
  const visibleNotice = notice?.scope === bound ? notice.text : '';
  const hasNext = view.loaded && view.hasNext && view.page < 1000;
  const filterText = filter?.scope === bound ? filter.text : '';
  const filterValid = isValidCatalogSearchText(filterText);
  const needle = filterValid ? filterText.trim() : '';
  const nameNeedle = needle.toLocaleLowerCase('tr-TR');
  const codeNeedle = needle.toLowerCase();
  const displayed = !filterValid ? [] : !needle ? view.categories :
    view.categories.filter(item => item.displayName.toLocaleLowerCase('tr-TR').includes(nameNeedle) ||
      item.code.toLowerCase().includes(codeNeedle));

  const styles = StyleSheet.create({
    card: {backgroundColor: palette.surface, borderColor: palette.border,
      borderWidth: 1, borderRadius: 12, padding: space.md, marginTop: space.lg},
    title: {color: palette.ink, fontSize: 17, fontWeight: '800'},
    hint: {color: palette.muted, fontSize: 14, lineHeight: 21, marginTop: space.sm},
    item: {borderTopWidth: 1, borderTopColor: palette.border,
      paddingVertical: space.sm, marginTop: space.sm},
    itemTitle: {color: palette.ink, fontSize: 15, fontWeight: '700'},
    filter: {color: palette.ink, backgroundColor: palette.surfaceAlt,
      borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      minHeight: layoutTokens.minTouchTarget, paddingHorizontal: space.md,
      fontSize: 16, marginTop: space.md},
    button: {backgroundColor: palette.surfaceAlt, borderWidth: 1, borderColor: palette.border,
      borderRadius: 10, minHeight: layoutTokens.minTouchTarget,
      paddingHorizontal: space.md, marginTop: space.md,
      alignItems: 'center', justifyContent: 'center'},
    buttonText: {color: palette.ink, fontSize: 15, fontWeight: '700'},
    disabled: {opacity: 0.45},
    notice: {color: palette.caution, marginTop: space.md, lineHeight: 20},
  });

  function describe(error: unknown): string {
    if (!(error instanceof PosApiFailure)) return 'Kategori önerileri alınamadı.';
    if (error.kind === 'UNAUTHORIZED') return 'Oturum sona erdi. Yeniden giriş yap.';
    if (error.kind === 'FORBIDDEN') return 'Bu mağazada kategori önerilerini görme yetkin yok.';
    if (error.kind === 'HTTP_ERROR' && error.status === 404) {
      return 'Kategori önerileri bu sunucuda kapalı.';
    }
    if (error.kind === 'NETWORK_UNAVAILABLE' || error.kind === 'TIMEOUT') {
      return 'Bağlantı yok. Önerileri manuel olarak yeniden yükle.';
    }
    if (error.kind === 'INVALID_RESPONSE') {
      return 'Sunucunun kategori önerileri doğrulanamadı.';
    }
    return 'Kategori önerileri alınamadı.';
  }

  const canUseRenderedAction = () => isCurrent() && !busy && !pending.current &&
    generation.current === renderedGeneration;

  function editFilter(text: string) {
    if (!canUseRenderedAction() || !view.loaded) return;
    // Retire old row actions immediately, even before React commits the filter.
    filterRevision.current++;
    setFilter({scope: bound, text});
  }

  async function load(more: boolean) {
    if (!canUseRenderedAction() || (more && (!view.loaded || !hasNext))) return;
    const requestedPage = more ? view.page + 1 : 0;
    const epoch = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    if (!more) {
      setSnapshot(empty(bound));
      setSelected(null);
      setFilter(null);
    }
    try {
      const result = await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .listInternalCategoryProposals({
          accessToken: session.accessToken, merchantId, storeId,
          page: requestedPage, limit: 20,
        });
      if (epoch !== generation.current || !isCurrent()) return;
      if (result.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
          result.storeId.toLowerCase() !== storeId.toLowerCase() ||
          result.page !== requestedPage || result.limit !== 20 ||
          result.categories.length > 20 ||
          (result.hasNext && result.categories.length !== 20)) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      const prior = more ? view.categories : [];
      const ids = new Set(prior.map(x => x.id.toLowerCase()));
      const codes = new Set(prior.map(x => x.code));
      for (const row of result.categories) {
        if (row.status !== 'PROPOSED_UNVERIFIED' ||
            row.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
            ids.has(row.id.toLowerCase()) || codes.has(row.code)) {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        ids.add(row.id.toLowerCase());
        codes.add(row.code);
      }
      setSnapshot({scope: bound, loaded: true, page: requestedPage,
        hasNext: result.hasNext, categories: [...prior, ...result.categories]});
    } catch (error) {
      if (epoch !== generation.current || !isCurrent()) return;
      // Fail closed. Never display an old proposal page after denied/invalid/network.
      setSnapshot(empty(bound));
      setSelected(null);
      setFilter(null);
      setNotice({scope: bound, text: describe(error)});
    } finally {
      if (epoch === generation.current && isCurrent()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <View testID="internal-category-proposal-panel" style={styles.card}>
      <Text style={styles.title}>Kategori önerileri (ONAYSIZ)</Text>
      <Text style={styles.hint}>
        Yalnızca yönetici incelemesi. Bunlar henüz onaylı veya satışta kullanılan
        kategoriler değildir; fiyat, KDV, stok ve ödeme belirlemez.
      </Text>
      <InternalCategoryProposalCreatePanel
        palette={palette} baseUrl={baseUrl} session={session}
        merchantId={merchantId} storeId={storeId}/>
      <Pressable testID="internal-category-proposal-refresh"
        accessibilityRole="button" accessibilityLabel="Onaysız kategori önerilerini görüntüle"
        accessibilityState={{disabled: busy}} disabled={busy}
        style={[styles.button, busy && styles.disabled]}
        onPress={() => {void load(false);}}>
        <Text style={styles.buttonText}>{busy ? 'Yükleniyor…' : 'Önerileri görüntüle / yenile'}</Text>
      </Pressable>
      {view.loaded && view.categories.length === 0 ? (
        <Text testID="internal-category-proposal-empty" style={styles.hint}>
          Bu işletmede onaysız kategori önerisi bulunamadı.
        </Text>
      ) : null}
      {view.loaded && view.categories.length > 0 ? (
        <>
          <TextInput testID="internal-category-proposal-filter"
            accessibilityLabel="Yüklenen kategorilerde ad veya kod ara"
            placeholder="Yüklenen kategorilerde ara" placeholderTextColor={palette.muted}
            value={filterText} onChangeText={editFilter} maxLength={64}
            autoCorrect={false} autoCapitalize="none" editable={!busy} style={styles.filter}/>
          <Text testID="internal-category-proposal-count"
            accessibilityLiveRegion="polite" style={styles.hint}>
            {displayed.length + ' / ' + view.categories.length + ' yüklenen kategori'}
          </Text>
          {hasNext ? <Text style={styles.hint}>
            Arama yalnızca yüklenen kategorileri kapsar. Diğer sayfaları manuel getir.
          </Text> : null}
          {!filterValid ? (
            <Text testID="internal-category-proposal-invalid-filter"
              accessibilityLiveRegion="polite" style={styles.notice}>Geçersiz arama metni.</Text>
          ) : displayed.length === 0 ? (
            <Text testID="internal-category-proposal-no-match" style={styles.hint}>
              Yüklenen kategorilerde eşleşme yok.
            </Text>
          ) : null}
          {selected?.scope === bound && !displayed.some(row => row.id === selected.categoryId) ? (
            <Text testID="internal-category-proposal-hidden-selection" style={styles.hint}>
              Filtre dışında kalan açık kategori incelemesi korunuyor.
            </Text>
          ) : null}
        </>
      ) : null}
      {displayed.map(item => (
        <View key={item.id} testID={'internal-category-proposal-item-' + item.id}
          style={styles.item}>
          <Text style={styles.itemTitle}>{item.displayName} · {item.code}</Text>
          <Text style={styles.hint}>Durum: ONAYSIZ ÖNERİ · Satışta kullanılmaz</Text>
          <Pressable testID={'internal-category-proposal-products-open-' + item.id}
            accessibilityRole="button"
            accessibilityLabel={item.displayName + ' için ONAYSIZ bağlı ürün kimliklerini görüntüle'}
            accessibilityState={{disabled: busy}} disabled={busy}
            style={[styles.button, busy && styles.disabled]}
            onPress={() => {
              if (!canUseRenderedAction() || renderedFilterRevision !== filterRevision.current ||
                  !displayed.some(row => row.id === item.id &&
                    row.code === item.code &&
                    row.status === 'PROPOSED_UNVERIFIED') ||
                  item.merchantId.toLowerCase() !== merchantId.toLowerCase()) return;
              setSelected({scope: bound, categoryId: item.id});
            }}>
            <Text style={styles.buttonText}>Ürün ve inceleme geçmişi (ONAYSIZ)</Text>
          </Pressable>
        </View>
      ))}
      {selected?.scope === bound &&
       view.categories.some(item => item.id === selected.categoryId) ? (
        <View testID="internal-category-proposal-selected-previews">
          <InternalCategoryProposalProductPanel
            key={'category-product:' + bound.userId + ':' + bound.merchantId +
              ':' + bound.storeId + ':' + selected.categoryId}
            palette={palette} baseUrl={baseUrl} session={session}
            merchantId={merchantId} storeId={storeId}
            category={view.categories.find(item => item.id === selected.categoryId)!}/>
          <InternalCategoryOwnerReviewHistoryPanel
            key={'category-review:' + bound.userId + ':' + bound.merchantId +
              ':' + bound.storeId + ':' + selected.categoryId}
            palette={palette} baseUrl={baseUrl} session={session}
            merchantId={merchantId} storeId={storeId}
            category={view.categories.find(item => item.id === selected.categoryId)!}/>
        </View>
      ) : null}
      {categoryReviewRuntime ? <InternalCategoryReviewSubmissionPanel
        palette={palette} baseUrl={baseUrl} session={session} merchantId={merchantId}
        storeId={storeId} runtime={categoryReviewRuntime}
        category={selected?.scope === bound ?
          view.categories.find(item => item.id === selected.categoryId) ?? null : null}/>
        : null}
      {hasNext ? (
        <Pressable testID="internal-category-proposal-more"
          accessibilityRole="button" accessibilityLabel="Sonraki kategori önerisi sayfası"
          accessibilityState={{disabled: busy}} disabled={busy}
          style={[styles.button, busy && styles.disabled]}
          onPress={() => {void load(true);}}>
          <Text style={styles.buttonText}>Daha fazla öneri</Text>
        </Pressable>
      ) : null}
      {visibleNotice ? (
        <Text testID="internal-category-proposal-notice" accessibilityLiveRegion="polite"
          style={styles.notice}>{visibleNotice}</Text>
      ) : null}
    </View>
  );
}
