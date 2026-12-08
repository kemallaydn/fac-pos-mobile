import React, {useEffect, useRef, useState} from 'react';
import InternalProductCategoryHistoryPanel from './InternalProductCategoryHistoryPanel';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalUnverifiedCategory,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string; productId: string; onCancel: () => void;
}>;
type Scope = Readonly<{
  bearer: string; expiresAt: string; userId: string; merchantId: string;
  storeId: string; productId: string; role: string; baseUrl: string;
  context: PosSessionSnapshot['context']; session: PosSessionSnapshot;
}>;
type CategoryState = Readonly<{
  scope: Scope; loaded: boolean; page: number; hasNext: boolean;
  categories: readonly InternalUnverifiedCategory[];
}>;
type Notice = Readonly<{scope: Scope; text: string}>;
const empty = (scope: Scope): CategoryState => ({
  scope, loaded: false, page: 0, hasNext: false, categories: [],
});

/**
 * A manager submits a product/category PROPOSAL only. Never a published
 * category, a cashier category picker, or an inventory/price authority.
 */
export default function InternalProductCategoryProposalPanel({
  palette, baseUrl, session, merchantId, storeId, productId, onCancel,
}: Props) {
  const role = session.context.merchants.find(m => m.id === merchantId)?.role ?? 'UNKNOWN';
  const next: Scope = {
    bearer: session.accessToken, expiresAt: session.accessTokenExpiresAt,
    userId: session.user.id, merchantId, storeId, productId, role, baseUrl,
    context: session.context, session,
  };
  const scopeRef = useRef<Scope>(next);
  const old = scopeRef.current;
  if (old.bearer !== next.bearer || old.expiresAt !== next.expiresAt ||
      old.userId !== next.userId || old.merchantId !== next.merchantId ||
      old.storeId !== next.storeId || old.productId !== next.productId ||
      old.role !== next.role || old.baseUrl !== next.baseUrl ||
      old.context !== next.context || old.session !== next.session) {
    scopeRef.current = next;
  }
  const bound = scopeRef.current;
  const [snapshot, setSnapshot] = useState<CategoryState>(() => empty(bound));
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const uncertain = useRef(false);
  const submitted = useRef(false);
  const generation = useRef(0);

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

  function reset() {
    generation.current++;
    pending.current = false;
    uncertain.current = false;
    submitted.current = false;
    setSnapshot(empty(scopeRef.current));
    setNotice(null);
    setBusy(false);
  }
  useEffect(() => {
    reset();
  }, [session, session.accessToken, session.accessTokenExpiresAt, session.context,
    session.user.id, merchantId, storeId, productId, baseUrl, role]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      scopeRef.current = {...scopeRef.current};
      reset();
    });
    return () => sub.remove();
  }, []);
  useEffect(() => () => {
    scopeRef.current = {...scopeRef.current};
    generation.current++;
  }, []);

  if (!allowed()) return null;
  const view = snapshot.scope === bound ? snapshot : empty(bound);
  const visibleNotice = notice?.scope === bound ? notice.text : '';
  const canFetch = !busy && !pending.current && !uncertain.current &&
    !submitted.current;
  const hasNext = view.loaded && view.hasNext && view.page < 1000;
  const canPropose = canFetch && view.loaded;
  const styles = StyleSheet.create({
    panel: {borderColor: palette.border, backgroundColor: palette.surface,
      borderWidth: 1, borderRadius: 12, padding: space.md, marginTop: space.md},
    title: {fontSize: 16, fontWeight: '800', color: palette.ink},
    hint: {fontSize: 14, color: palette.muted, lineHeight: 21, marginTop: space.sm},
    item: {borderTopWidth: 1, borderTopColor: palette.border, marginTop: space.md,
      paddingVertical: space.sm},
    itemName: {fontSize: 15, fontWeight: '700', color: palette.ink},
    button: {borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      backgroundColor: palette.surfaceAlt, minHeight: layoutTokens.minTouchTarget,
      alignItems: 'center', justifyContent: 'center',
      paddingHorizontal: space.md, marginTop: space.md},
    buttonText: {color: palette.ink, fontWeight: '700', fontSize: 15},
    disabled: {opacity: 0.45},
    notice: {color: palette.caution, fontSize: 14, marginTop: space.md},
  });
  const feedback = (error: unknown): string => {
    if (!(error instanceof PosApiFailure)) return 'Kategori önerisi doğrulanamadı.';
    if (error.kind === 'UNAUTHORIZED') return 'Oturum geçersiz. Yeniden giriş yap.';
    if (error.kind === 'FORBIDDEN') return 'Bu mağazada öneri yapma yetkin yok.';
    if (error.kind === 'HTTP_ERROR' && error.status === 404) {
      return 'Ürün/kategori önerisi bulunamadı veya özellik kapalı.';
    }
    if (error.kind === 'HTTP_ERROR' && error.status === 409) {
      return 'Bu ürün-kategori ilişkisi zaten önerilmiş. Sunucudan kontrol et.';
    }
    if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE' ||
        error.kind === 'INVALID_RESPONSE') {
      return 'İşlem sonucu BELİRSİZ. Tekrar göndermeden önce sunucudaki önerileri kontrol et.';
    }
    return 'İşlem reddedildi. Yeniden göndermeden önce sunucuyu kontrol et.';
  };

  async function load(more: boolean) {
    if (!isCurrent() || !canFetch || pending.current || (more && !hasNext)) return;
    const page = more ? view.page + 1 : 0;
    const ticket = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    if (!more) setSnapshot(empty(bound));
    try {
      const response = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).listInternalCategoryProposals({
        accessToken: bound.bearer, merchantId, storeId, page, limit: 20,
      });
      if (ticket !== generation.current || !isCurrent()) return;
      const prior = more ? view.categories : [];
      const ids = new Set(prior.map(x => x.id.toLowerCase()));
      const codes = new Set(prior.map(x => x.code));
      for (const item of response.categories) {
        if (item.status !== 'PROPOSED_UNVERIFIED' ||
            item.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
            ids.has(item.id.toLowerCase()) || codes.has(item.code)) {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        ids.add(item.id.toLowerCase());
        codes.add(item.code);
      }
      setSnapshot({scope: bound, loaded: true, page,
        hasNext: response.hasNext, categories: [...prior, ...response.categories]});
    } catch (error) {
      if (ticket !== generation.current || !isCurrent()) return;
      setSnapshot(empty(bound));
      setNotice({scope: bound, text: feedback(error)});
    } finally {
      if (ticket === generation.current && isCurrent()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  async function propose(category: InternalUnverifiedCategory) {
    if (!isCurrent() || !canPropose || pending.current ||
        uncertain.current || submitted.current ||
        !view.categories.some(x => x.id === category.id &&
          x.code === category.code && x.status === 'PROPOSED_UNVERIFIED') ||
        category.merchantId.toLowerCase() !== merchantId.toLowerCase()) return;
    const ticket = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const receipt = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).proposeInternalProductCategory({
        accessToken: bound.bearer, merchantId, storeId,
        productId, categoryId: category.id,
      });
      if (ticket !== generation.current || !isCurrent()) return;
      if (receipt.status !== 'PROPOSED_UNVERIFIED' ||
          receipt.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
          receipt.originStoreId.toLowerCase() !== storeId.toLowerCase() ||
          receipt.productId.toLowerCase() !== productId.toLowerCase() ||
          receipt.categoryId.toLowerCase() !== category.id.toLowerCase()) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      submitted.current = true;
      setNotice({scope: bound, text:
        'ONAYSIZ ürün-kategori ilişkisi önerildi. Satışta kullanılmaz.'});
    } catch (error) {
      if (ticket !== generation.current || !isCurrent()) return;
      // Even a missing response may mean the server persisted the write.
      uncertain.current = true;
      if (error instanceof PosApiFailure &&
          (error.kind === 'UNAUTHORIZED' || error.kind === 'FORBIDDEN' ||
           error.kind === 'INVALID_RESPONSE')) {
        setSnapshot(empty(bound));
      }
      setNotice({scope: bound, text: feedback(error)});
    } finally {
      if (ticket === generation.current && isCurrent()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <View testID="internal-product-category-panel" style={styles.panel}>
      <Text style={styles.title}>Ürün kategori eşleştirme önerisi (ONAYSIZ)</Text>
      <Text style={styles.hint}>
        Bu işlem yalnızca yönetici önerisidir. Kategori onaylamaz; fiyat, stok,
        KDV veya kasa işlemlerini değiştirmez.
      </Text>
      <InternalProductCategoryHistoryPanel
        palette={palette} baseUrl={baseUrl} session={session}
        merchantId={merchantId} storeId={storeId} productId={productId}
        categories={view.categories}/>
      <Pressable testID="internal-product-category-load"
        accessibilityRole="button"
        accessibilityLabel="Onaysız kategori seçeneklerini getir"
        accessibilityState={{disabled: !canFetch}} disabled={!canFetch}
        style={[styles.button, !canFetch && styles.disabled]}
        onPress={() => {void load(false);}}>
        <Text style={styles.buttonText}>{busy ? 'Yükleniyor…' : 'Kategori önerilerini getir'}</Text>
      </Pressable>
      {view.loaded && view.categories.length === 0 ? (
        <Text style={styles.hint}>Bu işletmede kategori önerisi bulunamadı.</Text>
      ) : null}
      {view.categories.map(category => (
        <View key={category.id} style={styles.item}
          testID={'internal-product-category-item-' + category.id}>
          <Text style={styles.itemName}>{category.displayName} · {category.code}</Text>
          <Pressable testID={'internal-product-category-propose-' + category.id}
            accessibilityRole="button"
            accessibilityLabel={category.code + ' için ONAYSIZ ürün ilişkisi öner'}
            accessibilityState={{disabled: !canPropose}} disabled={!canPropose}
            style={[styles.button, !canPropose && styles.disabled]}
            onPress={() => {void propose(category);}}>
            <Text style={styles.buttonText}>ONAYSIZ ilişki öner</Text>
          </Pressable>
        </View>
      ))}
      {hasNext && canFetch ? (
        <Pressable testID="internal-product-category-more"
          accessibilityRole="button"
          accessibilityLabel="Daha fazla onaysız kategori yükle"
          accessibilityState={{disabled: !canFetch}} disabled={!canFetch}
          style={styles.button} onPress={() => {void load(true);}}>
          <Text style={styles.buttonText}>Daha fazla öneri</Text>
        </Pressable>
      ) : null}
      {visibleNotice ? (
        <Text testID="internal-product-category-notice"
          accessibilityLiveRegion="polite"
          style={styles.notice}>{visibleNotice}</Text>
      ) : null}
      <Pressable testID="internal-product-category-close"
        accessibilityRole="button"
        accessibilityLabel="Kategori öneri ekranını kapat"
        style={styles.button}
        onPress={() => {if (isCurrent() && !pending.current) onCancel();}}>
        <Text style={styles.buttonText}>Kapat</Text>
      </Pressable>
    </View>
  );
}
