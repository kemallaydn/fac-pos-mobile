import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalCategoryReviewEvidence,
  type InternalUnverifiedCategory,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string; category: InternalUnverifiedCategory;
}>;
type Scope = Readonly<{
  session: PosSessionSnapshot; context: PosSessionSnapshot['context'];
  bearer: string; expiresAt: string; userId: string; role: string;
  merchantId: string; storeId: string; categoryId: string; baseUrl: string;
}>;
type Page = Readonly<{
  scope: Scope; loaded: boolean; page: number; hasNext: boolean;
  reviews: readonly InternalCategoryReviewEvidence[];
}>;
type Notice = Readonly<{scope: Scope; message: string}>;
const empty = (scope: Scope): Page => ({
  scope, loaded: false, page: 0, hasNext: false, reviews: [],
});
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

function describe(error: unknown): string {
  if (!(error instanceof PosApiFailure)) return 'Kategori inceleme kayıtları alınamadı.';
  if (error.kind === 'UNAUTHORIZED') return 'Oturum sona erdi. Yeniden giriş yap.';
  if (error.kind === 'FORBIDDEN') return 'Kategori inceleme geçmişini görme yetkin yok.';
  if (error.kind === 'HTTP_ERROR' && error.status === 404) {
    return 'Kategori inceleme geçmişi bulunamadı veya sunucuda kapalı.';
  }
  if (error.kind === 'INVALID_RESPONSE') return 'İnceleme geçmişi doğrulanamadı.';
  if (error.kind === 'NETWORK_UNAVAILABLE' || error.kind === 'TIMEOUT') {
    return 'Bağlantı yok. İnceleme geçmişini manuel yeniden yükle.';
  }
  return 'Kategori inceleme kayıtları alınamadı.';
}

/**
 * Manual, manager-only read of independent OWNER review observations.
 * REVIEW_ONLY_UNVERIFIED never means category or sale authorization.
 */
export default function InternalCategoryOwnerReviewHistoryPanel({
  palette, baseUrl, session, merchantId, storeId, category,
}: Props) {
  const categoryId = category.id;
  const role = session.context.merchants.find(m => same(m.id, merchantId))?.role ?? '';
  const proposed: Scope = {
    session, context: session.context, bearer: session.accessToken,
    expiresAt: session.accessTokenExpiresAt, userId: session.user.id, role,
    merchantId, storeId, categoryId, baseUrl,
  };
  const scopeRef = useRef<Scope>(proposed);
  const previous = scopeRef.current;
  if (previous.session !== proposed.session || previous.context !== proposed.context ||
      previous.bearer !== proposed.bearer || previous.expiresAt !== proposed.expiresAt ||
      previous.userId !== proposed.userId || previous.role !== proposed.role ||
      previous.merchantId !== proposed.merchantId ||
      previous.storeId !== proposed.storeId ||
      previous.categoryId !== proposed.categoryId || previous.baseUrl !== proposed.baseUrl) {
    scopeRef.current = proposed;
  }
  const bound = scopeRef.current;
  const [snapshot, setSnapshot] = useState<Page>(() => empty(bound));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const generation = useRef(0);
  const pending = useRef(false);
  const mounted = useRef(true);
  const renderedGeneration = generation.current;

  const allowed = () => {
    const merchant = session.context.merchants.find(m => same(m.id, merchantId));
    return sessionHasValidScope(session) &&
      same(session.context.userId, session.user.id) &&
      (merchant?.role === 'OWNER' || merchant?.role === 'MANAGER') &&
      merchant.stores.some(item => same(item.id, storeId)) &&
      same(category.merchantId, merchantId) &&
      category.status === 'PROPOSED_UNVERIFIED' &&
      merchant.role === bound.role;
  };
  const current = () => mounted.current && scopeRef.current === bound &&
    allowed() && session.context === bound.context &&
    session.accessToken === bound.bearer &&
    session.accessTokenExpiresAt === bound.expiresAt &&
    session.user.id === bound.userId;

  const reset = () => {
    generation.current++;
    pending.current = false;
    setSnapshot(empty(scopeRef.current));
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
      scopeRef.current = {...scopeRef.current};
    };
  }, []);

  if (!allowed()) return null;
  const view = snapshot.scope === bound ? snapshot : empty(bound);
  const visibleNotice = notice?.scope === bound ? notice.message : '';
  const canMore = view.loaded && view.hasNext && view.page < 1000;

  async function load(more: boolean) {
    if (!current() || pending.current || renderedGeneration !== generation.current ||
        (more && !canMore)) return;
    const requestedPage = more ? view.page + 1 : 0;
    const epoch = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    if (!more) setSnapshot(empty(bound));
    try {
      const result = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).listInternalCategoryOwnerReviews({
        accessToken: bound.bearer, merchantId, storeId,
        categoryId, page: requestedPage, limit: 20,
      });
      if (epoch !== generation.current || !current()) return;
      if (!same(result.merchantId, merchantId) ||
          !same(result.storeId, storeId) ||
          !same(result.categoryId, categoryId) ||
          result.categoryStatus !== 'PROPOSED_UNVERIFIED' ||
          result.page !== requestedPage || result.limit !== 20 ||
          result.reviews.length > 20 ||
          (result.hasNext && result.reviews.length !== 20)) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      const prior = more ? view.reviews : [];
      const ids = new Set(prior.map(item => item.requestId.toLowerCase()));
      const versions = new Set(prior.map(item => item.version));
      let last = prior.length > 0 ? Number(prior[prior.length - 1].version) :
        1_000_000_000_001;
      for (const item of result.reviews) {
        const version = Number(item.version);
        if (item.status !== 'REVIEW_ONLY_UNVERIFIED' ||
            ids.has(item.requestId.toLowerCase()) ||
            versions.has(item.version) ||
            version >= last ||
            (more && prior.length > 0 && version !== last - 1)) {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        last = version;
        ids.add(item.requestId.toLowerCase());
        versions.add(item.version);
      }
      setSnapshot({scope: bound, loaded: true, page: requestedPage,
        hasNext: result.hasNext, reviews: [...prior, ...result.reviews]});
    } catch (error) {
      if (epoch !== generation.current || !current()) return;
      setSnapshot(empty(bound));
      setNotice({scope: bound, message: describe(error)});
    } finally {
      if (epoch === generation.current && current()) {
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
    label: {color: palette.ink, fontSize: 15, fontWeight: '700'},
    button: {backgroundColor: palette.surfaceAlt, borderColor: palette.border,
      borderRadius: 10, borderWidth: 1, minHeight: layoutTokens.minTouchTarget,
      paddingHorizontal: space.md, alignItems: 'center', justifyContent: 'center',
      marginTop: space.md},
    buttonText: {color: palette.ink, fontSize: 15, fontWeight: '700'},
    disabled: {opacity: 0.45},
    warning: {color: palette.caution, fontSize: 14, marginTop: space.md},
  });
  return (
    <View testID="internal-category-review-history-panel" style={styles.card}>
      <Text style={styles.heading}>
        Kategori inceleme geçmişi (ONAYSIZ): {category.displayName}
      </Text>
      <Text style={styles.hint}>
        Sahibin geçmiş inceleme tavsiyeleri. Doğrulama gerekli veya revizyon
        isteniyor olması kategoriye satış, fiyat, KDV veya stok yetkisi vermez.
      </Text>
      <Pressable testID="internal-category-review-history-refresh"
        accessibilityRole="button"
        accessibilityLabel="Kategori için onaysız inceleme geçmişini görüntüle"
        accessibilityState={{disabled: busy}} disabled={busy}
        style={[styles.button, busy && styles.disabled]}
        onPress={() => {void load(false);}}>
        <Text style={styles.buttonText}>
          {busy ? 'Yükleniyor…' : 'İnceleme geçmişini getir / yenile'}
        </Text>
      </Pressable>
      {view.loaded && view.reviews.length === 0 ? (
        <Text testID="internal-category-review-history-empty" style={styles.hint}>
          Bu ONAYSIZ kategori için inceleme kaydı bulunamadı.
        </Text>
      ) : null}
      {view.reviews.map(item => (
        <View key={item.requestId}
          testID={'internal-category-review-history-item-' + item.requestId}
          style={styles.row}>
          <Text style={styles.label}>
            Sürüm {item.version} · {item.decision === 'NEEDS_REVISION' ?
              'DÜZELTME GEREKLİ' : 'EK DOĞRULAMA GEREKLİ'}
          </Text>
          <Text style={styles.hint}>{item.recordedAt}</Text>
          <Text style={styles.hint}>Durum: ONAYSIZ inceleme, satışta kullanılmaz.</Text>
        </View>
      ))}
      {canMore ? (
        <Pressable testID="internal-category-review-history-more"
          accessibilityRole="button" accessibilityLabel="Önceki inceleme kayıtları"
          accessibilityState={{disabled: busy}} disabled={busy}
          style={[styles.button, busy && styles.disabled]}
          onPress={() => {void load(true);}}>
          <Text style={styles.buttonText}>Daha eski incelemeler</Text>
        </Pressable>
      ) : null}
      {visibleNotice ? (
        <Text testID="internal-category-review-history-notice"
          accessibilityLiveRegion="polite" style={styles.warning}>
          {visibleNotice}
        </Text>
      ) : null}
    </View>
  );
}
