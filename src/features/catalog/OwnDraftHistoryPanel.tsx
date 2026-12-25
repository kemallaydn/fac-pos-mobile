import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure,
  type OwnIdentityDraftSummary, type IdentityDraftSnapshot,
} from '../../infrastructure/http/PosApiClient';
import type {CatalogDraftLine} from './catalogDraftModel';
import {
  buildUnpricedDraftRestorePreview, type DraftRestorePreview,
} from './draftRestorePreview';
import {
  sessionHasValidScope, type PosSessionSnapshot, type PosStoreSelection,
} from '../session/posSessionModel';

type Props = Readonly<{
  palette: PosPalette;
  baseUrl: string;
  session: PosSessionSnapshot;
  store: PosStoreSelection;
  terminalId: string;
  lines: readonly CatalogDraftLine[];
  onRestore(snapshot: IdentityDraftSnapshot): void;
  onDeleted?(draftId: string): void;
}>;

type HistoryCursor = Readonly<{beforeUpdatedAt: string; beforeDraftId: string}>;

function describeDraft(row: OwnIdentityDraftSummary): string {
  return 'Taslak: ' + row.draftId + '\n' + row.itemCount + ' ürün · Sürüm ' +
    row.version + '\n' + new Date(row.updatedAt).toLocaleString('tr-TR');
}

/**
 * Metadata-only history for a single verified actor, store and trusted terminal.
 * A selected row must be fetched with fresh server authorization and confirmed
 * before replacing the volatile basket. This is NOT an invoice or paid sale.
 */
export default function OwnDraftHistoryPanel({
  palette, baseUrl, session, store, terminalId, lines, onRestore, onDeleted,
}: Props) {
  const [history, setHistory] = useState<readonly OwnIdentityDraftSummary[] | null>(null);
  const [referenceFilter, setReferenceFilter] = useState('');
  const filterRevision = useRef(0);
  const [renderedFilterRevision, setRenderedFilterRevision] = useState(0);
  // Keep only request boundaries. Even a backwards step must reauthorize on the server.
  const [cursors, setCursors] = useState<readonly HistoryCursor[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState<{
    row: OwnIdentityDraftSummary; fingerprint: string;
  } | null>(null);
  const [notice, setNotice] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<OwnIdentityDraftSummary | null>(null);
  const [preview, setPreview] = useState<{
    row: OwnIdentityDraftSummary;
    snapshot: IdentityDraftSnapshot;
    fingerprint: string;
    comparison: DraftRestorePreview;
  } | null>(null);
  const generation = useRef(0);
  const listVersion = useRef(0);
  const renderedListVersion = listVersion.current;
  const previewRef = useRef(preview);
  previewRef.current = preview;
  // Exact render identities reject native callbacks retained after a newer
  // list or confirmation replaces the old one in the SAME auth scope.
  const historyRef = useRef(history);
  historyRef.current = history;
  const confirmedRef = useRef(confirmed);
  confirmedRef.current = confirmed;
  const deleteConfirmRef = useRef(deleteConfirm);
  deleteConfirmRef.current = deleteConfirm;
  const pending = useRef(false);
  const mounted = useRef(true);
  // Retire all confirmation intents synchronously, not just after a render.
  // A cancel or a replacement followed immediately by an old native confirm
  // must not send a GET/DELETE for the retired intent.
  const clearIntents = useCallback(() => {
    confirmedRef.current = null;
    deleteConfirmRef.current = null;
    previewRef.current = null;
    setConfirmed(null);
    setDeleteConfirm(null);
    setPreview(null);
  }, []);
  // Render-time identity fence. Effects may run after a retained native press.
  const latestScope = useRef({session, baseUrl, store, terminalId});
  latestScope.current = {session, baseUrl, store, terminalId};
  const linesRef = useRef(lines);
  linesRef.current = lines;
  const retireMountedRequests = useCallback(() => {
    mounted.current = false;
    generation.current++;
    listVersion.current++;
  }, []);
  useEffect(() => {
    mounted.current = true;
    return retireMountedRequests;
  }, [retireMountedRequests]);
  useEffect(() => {
    // A preview is a transient confirmation, never a persisted local draft.
    // Invalidate in-flight restore reads when the app loses foreground.
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      generation.current++;
      pending.current = false;
      setBusy(false);
      setHistory(null);
      setReferenceFilter('');
      listVersion.current++;
      setCursors([]);
      setNotice('');
      clearIntents();
    });
    return () => sub.remove();
  }, [clearIntents]);
  useEffect(() => {
    // Any bearer, user, store or terminal scope change makes previous options
    // and all in-flight replies untrusted. No cross-scope restore.
    generation.current++;
    pending.current = false;
    setBusy(false);
    setHistory(null);
    setReferenceFilter('');
    listVersion.current++;
    setCursors([]);
    clearIntents();
    setNotice('');
  }, [session, session.accessToken, session.user.id, session.accessTokenExpiresAt,
      session.context, store.merchantId, store.storeId, terminalId, baseUrl, clearIntents]);
  useEffect(() => {
    clearIntents();
  }, [lines, clearIntents]);

  const styles = StyleSheet.create({
    card: {
      borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface,
      borderRadius: 16, padding: space.lg, marginTop: space.md,
    },
    title: {fontSize: 18, fontWeight: '800', color: palette.ink},
    hint: {fontSize: 14, color: palette.muted, marginTop: space.sm, lineHeight: 21},
    button: {
      minHeight: layoutTokens.minTouchTarget, justifyContent: 'center',
      borderWidth: 1, borderColor: palette.border, borderRadius: 10,
      backgroundColor: palette.surfaceAlt, marginTop: space.sm, padding: space.md,
    },
    buttonText: {fontSize: 15, fontWeight: '700', color: palette.ink},
    input: {
      minHeight: layoutTokens.minTouchTarget, borderWidth: 1, borderColor: palette.border,
      borderRadius: 10, color: palette.ink, backgroundColor: palette.surfaceAlt,
      marginTop: space.sm, padding: space.md, fontSize: 16,
    },
    disabled: {opacity: 0.45},
    warning: {color: palette.caution, marginTop: space.sm, lineHeight: 21},
  });

  // Capture the rendered primitives: callers may mutate an object in place
  // before React delivers its next render. Never substitute a new bearer or
  // store in a confirmation admitted against the previous snapshot.
  const bearer = session.accessToken;
  const expiresAt = session.accessTokenExpiresAt;
  const actorId = session.user.id;
  const context = session.context;
  const merchantId = store.merchantId;
  const storeId = store.storeId;
  const current = () => mounted.current && AppState.currentState === 'active' &&
    session.accessToken === bearer && session.accessTokenExpiresAt === expiresAt &&
    session.user.id === actorId && session.context === context &&
    store.merchantId === merchantId && store.storeId === storeId &&
    latestScope.current.session === session &&
    latestScope.current.baseUrl === baseUrl &&
    latestScope.current.terminalId === terminalId &&
    latestScope.current.store.merchantId === store.merchantId &&
    latestScope.current.store.storeId === store.storeId &&
    sessionHasValidScope(session) &&
    session.context.merchants.some(merchant =>
      merchant.id === store.merchantId &&
      merchant.stores.some(selected => selected.id === store.storeId));
  const scope = () => ({
    accessToken: bearer, merchantId, storeId, terminalId,
  });
  const message = (error: unknown) => {
    if (error instanceof PosApiFailure) {
      if (error.kind === 'UNAUTHORIZED') return 'Oturum bitti. Tekrar giriş yap.';
      if (error.kind === 'FORBIDDEN') return 'Mağaza veya terminal yetkisi kaldırıldı.';
      if (error.status === 404) return 'Taslak artık bulunamadı. Listeyi yenile.';
      if (error.status === 409) return 'Taslak sürümü değişti veya silindi. Listeyi yenile.';
      if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE') {
        return 'Sunucuya ulaşılamadı; mevcut ürün listesi korunuyor.';
      }
    }
    return 'Taslak doğrulanamadı. Mevcut ürün listesi değişmedi.';
  };

  async function loadHistory(direction: 'first' | 'older' | 'newer' = 'first') {
    if (pending.current || busy || !current() || listVersion.current !== renderedListVersion ||
        historyRef.current !== history) return;
    let next: readonly HistoryCursor[] = [];
    if (direction === 'older') {
      if (history?.length !== 10) return;
      const last = history[history.length - 1];
      next = [...cursors, {beforeUpdatedAt: last.updatedAt, beforeDraftId: last.draftId}];
    } else if (direction === 'newer') {
      if (!history || !cursors.length) return;
      next = cursors.slice(0, -1);
    }
    const cursor = next[next.length - 1];
    const token = ++generation.current;
    listVersion.current++;
    pending.current = true;
    setBusy(true);
    setHistory(null);
    setReferenceFilter('');
    clearIntents();
    setNotice('');
    try {
      const result = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).ownIdentityDraftHistory({
        ...scope(), limit: 10,
        ...cursor,
      });
      if (token !== generation.current || !current()) return;
      // Bump even if a test cache/provider returns the exact same array.
      // Old native row handlers must belong to this specific list load.
      listVersion.current++;
      setHistory(result.drafts);
      setCursors(next);
      if (!result.drafts.length) setNotice(next.length
        ? 'Bu sayfada taslak yok. Daha yeni taslaklara dönebilirsin.'
        : 'Bu terminalde kayıtlı taslak bulunamadı.');
    } catch (error) {
      if (token === generation.current && current()) {
        setCursors([]);
        setNotice(message(error));
      }
    } finally {
      if (token === generation.current && current()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  const validFilter = referenceFilter.length === 0 ||
    (referenceFilter.length <= 36 && !/[^0-9a-f-]/i.test(referenceFilter));
  const visibleHistory = validFilter ? history?.filter(row =>
    row.draftId.toLowerCase().includes(referenceFilter.toLowerCase())) : [];

  function editReferenceFilter(value: string) {
    if (!current() || busy || pending.current || !history?.length ||
        listVersion.current !== renderedListVersion || historyRef.current !== history) return;
    setRenderedFilterRevision(++filterRevision.current);
    if (confirmedRef.current || deleteConfirmRef.current || previewRef.current) {
      clearIntents();
      setNotice('Filtre değişti. Taslağı yeniden seç; sepet korundu.');
    }
    setReferenceFilter(value);
  }

  function choose(row: OwnIdentityDraftSummary) {
    if (!current() || busy || pending.current ||
        listVersion.current !== renderedListVersion ||
        filterRevision.current !== renderedFilterRevision ||
        historyRef.current !== history || !visibleHistory?.includes(row)) return;
    clearIntents();
    const next = {row, fingerprint: JSON.stringify(linesRef.current)};
    confirmedRef.current = next;
    setConfirmed(next);
    setNotice('Bu taslak mevcut listeyi değiştirecek. Önce taslağı kontrol et.');
  }

  /** Two separate taps bind deletion to the selected server ID and version. */
  function askDelete(row: OwnIdentityDraftSummary) {
    if (!current() || busy || pending.current ||
        listVersion.current !== renderedListVersion ||
        filterRevision.current !== renderedFilterRevision ||
        historyRef.current !== history || !visibleHistory?.includes(row)) return;
    clearIntents();
    // New object even for the same row: every delete prompt is a distinct intent.
    const next = {...row};
    deleteConfirmRef.current = next;
    setDeleteConfirm(next);
    setNotice('Bu kayıtlı taslak kalıcı olarak silinecek. Sepet korunacak. Onayla.');
  }

  function cancelDelete() {
    if (!current() || busy || pending.current || !deleteConfirm ||
        listVersion.current !== renderedListVersion ||
        deleteConfirmRef.current !== deleteConfirm || historyRef.current !== history) return;
    clearIntents();
    setNotice('Silme iptal edildi. Taslak ve sepet korundu.');
  }

  function cancelRestore() {
    if (!current() || busy || pending.current || !confirmed ||
        listVersion.current !== renderedListVersion ||
        confirmedRef.current !== confirmed || historyRef.current !== history) return;
    clearIntents();
    setNotice('Geri yükleme iptal edildi. Sepet korundu.');
  }

  async function deleteSelected() {
    if (busy || pending.current || !current() || !deleteConfirm ||
        listVersion.current !== renderedListVersion ||
        deleteConfirmRef.current !== deleteConfirm ||
        historyRef.current !== history || !history?.some(row =>
          row.draftId === deleteConfirm.draftId && row.version === deleteConfirm.version)) return;
    const row = deleteConfirm;
    const token = ++generation.current;
    pending.current = true;
    setBusy(true);
    clearIntents();
    setNotice('');
    try {
      await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .deleteIdentityDraft({...scope(), draftId: row.draftId, expectedVersion: row.version});
      if (token !== generation.current || !current()) return;
      setHistory(null);
      setReferenceFilter('');
      setCursors([]);
      setNotice('Taslak silindi. Güncel liste için yeniden listele. Sepet korundu.');
      onDeleted?.(row.draftId);
    } catch (error) {
      if (token === generation.current && current()) {
        // Lost DELETE response is ambiguous. Never automatically retry or
        // claim the server deleted anything; force a new history read.
        setHistory(null);
        setReferenceFilter('');
        setCursors([]);
        setNotice(error instanceof PosApiFailure &&
          (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE')
          ? 'Silme sonucu belirsiz. Tekrar silme; önce kayıtları yeniden listele.'
          : message(error));
      }
    } finally {
      if (token === generation.current && current()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  async function restoreSelected() {
    if (busy || pending.current || !current() || !confirmed ||
        listVersion.current !== renderedListVersion ||
        confirmedRef.current !== confirmed ||
        historyRef.current !== history || !history?.includes(confirmed.row)) return;
    const {row, fingerprint} = confirmed;
    if (fingerprint !== JSON.stringify(linesRef.current)) {
      clearIntents();
      setNotice('Ürün listesi değişti. Taslağı tekrar seç.');
      return;
    }
    const token = ++generation.current;
    pending.current = true;
    setBusy(true);
    clearIntents();
    setNotice('');
    try {
      const restored = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).getIdentityDraft({...scope(), draftId: row.draftId});
      if (token !== generation.current || !current()) return;
      if (fingerprint !== JSON.stringify(linesRef.current) ||
          restored.version !== row.version || restored.items.length !== row.itemCount) {
        setNotice('Taslak veya yerel ürünler değişti. Listeyi yenile ve tekrar seç.');
        return;
      }
      // Do NOT overwrite the basket here. Show a full product-identity and
      // quantity diff. Applying later re-fetches the exact same revision.
      const comparison = buildUnpricedDraftRestorePreview(linesRef.current, restored.items);
      const next = {row, snapshot: restored, fingerprint, comparison};
      previewRef.current = next;
      setPreview(next);
      setNotice('Önizlemeyi kontrol et; hiçbir ürün henüz değiştirilmedi.');
    } catch (error) {
      if (token === generation.current && current()) setNotice(message(error));
    } finally {
      if (token === generation.current && current()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  async function applyRestorePreview() {
    if (!preview || !current() || busy || pending.current ||
        listVersion.current !== renderedListVersion || previewRef.current !== preview) return;
    const {row, snapshot, fingerprint} = preview;
    if (fingerprint !== JSON.stringify(linesRef.current)) {
      clearIntents();
      setNotice('Ürün listesi değişti. Önizleme geçersiz; taslağı yeniden seç.');
      return;
    }
    const token = ++generation.current;
    pending.current = true;
    setBusy(true);
    clearIntents(); // Second tap cannot apply or submit twice.
    setNotice('');
    try {
      const refreshed = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).getIdentityDraft({...scope(), draftId: row.draftId});
      if (token !== generation.current || !current()) return;
      if (fingerprint !== JSON.stringify(linesRef.current) ||
          refreshed.draftId !== snapshot.draftId ||
          refreshed.version !== row.version ||
          refreshed.items.length !== row.itemCount ||
          JSON.stringify(refreshed.items) !== JSON.stringify(snapshot.items)) {
        setNotice('Taslak veya sepet önizlemeden sonra değişti. Hiçbir ürün değiştirilmedi.');
        return;
      }
      // Only the second, freshly authenticated read is committed. Existing
      // basket and draft revision remain untouched on ambiguity or conflict.
      onRestore(refreshed);
      setNotice('Önizleme onaylandı. Fiyatsız taslak geri yüklendi; satış yapılmadı.');
    } catch (error) {
      if (token === generation.current && current()) {
        setNotice(message(error) + ' Önizleme iptal edildi, sepet korundu.');
      }
    } finally {
      if (token === generation.current && current()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <View style={styles.card} testID="draft-history-panel">
      <Text style={styles.title}>Kayıtlı taslaklar</Text>
      <Text style={styles.hint}>
        Bu kullanıcı, mağaza ve terminal için sayfa başına 10 fiyatsız ürün taslağı.
        Kayıtlar değişebilir; güncel liste için ilk sayfayı yenile.
        Satış, stok ve ödeme kaydı değildir.
      </Text>
      <Pressable
        testID="draft-history-load" accessibilityRole="button"
        disabled={!current() || busy}
        accessibilityState={{disabled: !current() || busy}}
        onPress={() => {void loadHistory();}}
        style={[styles.button, busy && styles.disabled]}>
        <Text style={styles.buttonText}>
          {busy ? 'Yükleniyor…' : 'Kayıtlı taslakları listele (ilk sayfa)'}
        </Text>
      </Pressable>
      {history !== null ? (
        <Text testID="draft-history-page" accessibilityLiveRegion="polite" style={styles.hint}>
          {'Sayfa ' + (cursors.length + 1) + ' · ' + history.length + ' kayıt'}
        </Text>
      ) : null}
      {history !== null && cursors.length > 0 ? (
        <Pressable testID="draft-history-newer" accessibilityRole="button"
          accessibilityLabel={'Daha yeni taslaklar, sayfa ' + cursors.length}
          accessibilityHint="Önceki sayfayı sunucudan yeniden yükler"
          disabled={!current() || busy} accessibilityState={{disabled: !current() || busy}}
          onPress={() => {void loadHistory('newer');}} style={styles.button}>
          <Text style={styles.buttonText}>Daha yeni taslaklar</Text>
        </Pressable>
      ) : null}
      {history && history.length > 0 ? (
        <View testID="draft-history-reference-filter">
          <Text style={styles.hint}>Bu sayfada taslak referansıyla ara</Text>
          <TextInput testID="draft-history-reference-input"
            accessibilityLabel="Bu sayfada taslak referansıyla ara"
            accessibilityHint="Yalnız yüklenen kayıtları filtreler, sunucuya sorgu göndermez"
            autoCapitalize="none" autoCorrect={false} maxLength={36}
            placeholder="Taslak referansının bir bölümü"
            placeholderTextColor={palette.muted}
            editable={current() && !busy}
            value={referenceFilter} onChangeText={editReferenceFilter} style={styles.input}/>
          {referenceFilter ? (
            <Pressable testID="draft-history-reference-clear" accessibilityRole="button"
              disabled={!current() || busy} accessibilityState={{disabled: !current() || busy}}
              onPress={() => {
                if (filterRevision.current === renderedFilterRevision) editReferenceFilter('');
              }} style={styles.button}>
              <Text style={styles.buttonText}>Filtreyi temizle</Text>
            </Pressable>
          ) : null}
          {referenceFilter ? (
            <Text testID="draft-history-reference-count" accessibilityLiveRegion="polite"
              style={validFilter ? styles.hint : styles.warning}>
              {!validFilter ? 'Geçersiz referans: yalnızca 0–9, A–F ve tire kullan.' :
                (visibleHistory?.length ?? 0) + ' / ' + history.length + ' kayıt eşleşiyor. ' +
                (!visibleHistory?.length ? 'Bu sayfada eşleşme yok; diğer sayfalara bakabilirsin.' :
                  'Yalnız bu sayfadaki kayıtlar aranıyor.')}
            </Text>
          ) : null}
        </View>
      ) : null}
      {visibleHistory?.map(row => (
        <View key={row.draftId}>
        <Pressable testID={'draft-history-row-' + row.draftId}
          accessibilityRole="button" disabled={busy}
          onPress={() => choose(row)} style={styles.button}>
          <Text style={styles.buttonText}>
            {row.itemCount + ' ürün · Sürüm ' + row.version}
          </Text>
          <Text style={styles.hint}>
            {new Date(row.updatedAt).toLocaleString('tr-TR')}
          </Text>
          <Text style={styles.hint}>Taslak: {row.draftId}</Text>
        </Pressable>
        <Pressable
          testID={'draft-history-delete-' + row.draftId}
          accessibilityRole="button" disabled={busy}
          accessibilityLabel="Bu kayıtlı taslağı sil"
          onPress={() => askDelete(row)} style={styles.button}>
          <Text style={styles.warning}>Bu taslağı sil</Text>
        </Pressable>
        </View>
      ))}
      {history?.length === 10 ? (
        <Pressable testID="draft-history-older" accessibilityRole="button"
          disabled={!current() || busy}
          accessibilityState={{disabled: !current() || busy}}
          onPress={() => {void loadHistory('older');}} style={styles.button}>
          <Text style={styles.buttonText}>Daha eski taslaklar</Text>
        </Pressable>
      ) : null}
      {deleteConfirm ? (
        <View testID="draft-history-delete-prompt">
          <Text style={styles.title} accessibilityRole="header">Silinecek taslak</Text>
          <Text testID="draft-history-delete-target" style={styles.hint}
            accessibilityLiveRegion="polite">{describeDraft(deleteConfirm)}</Text>
          <Pressable
            testID="draft-history-delete-confirm" accessibilityRole="button"
            accessibilityLabel="Taslağı kalıcı silmeyi onayla" disabled={busy}
            accessibilityState={{disabled: busy}}
            onPress={() => {void deleteSelected();}} style={styles.button}>
            <Text style={styles.warning}>Kalıcı silmeyi onayla</Text>
          </Pressable>
          <Pressable testID="draft-history-delete-cancel" accessibilityRole="button"
            disabled={busy} accessibilityState={{disabled: busy}}
            onPress={cancelDelete} style={styles.button}>
            <Text style={styles.buttonText}>Vazgeç, taslağı koru</Text>
          </Pressable>
        </View>
      ) : null}
      {confirmed ? (
        <View testID="draft-history-restore-prompt">
          <Text style={styles.title} accessibilityRole="header">Yüklenecek taslak</Text>
          <Text testID="draft-history-restore-target" style={styles.hint}
            accessibilityLiveRegion="polite">{describeDraft(confirmed.row)}</Text>
          <Pressable
            testID="draft-history-confirm" accessibilityRole="button"
            disabled={busy} accessibilityState={{disabled: busy}}
            onPress={() => {void restoreSelected();}} style={styles.button}>
            <Text style={styles.buttonText}>Seçili taslağı yüklemeyi onayla</Text>
          </Pressable>
          <Pressable testID="draft-history-confirm-cancel" accessibilityRole="button"
            disabled={busy} accessibilityState={{disabled: busy}}
            onPress={cancelRestore} style={styles.button}>
            <Text style={styles.buttonText}>Vazgeç, sepeti koru</Text>
          </Pressable>
        </View>
      ) : null}
      {preview ? (
        <View testID="draft-history-restore-preview">
          <Text style={styles.title}>Geri yükleme önizlemesi · UNPRICED</Text>
          <Text testID="draft-history-preview-target" style={styles.hint}>
            {describeDraft(preview.row)}
          </Text>
          <Text testID="draft-history-restore-summary" style={styles.hint}>
            {'Eklenecek: ' + preview.comparison.added +
              ' · Çıkarılacak: ' + preview.comparison.removed +
              ' · Miktarı değişecek: ' + preview.comparison.quantityChanged +
              ' · Ürün kimliği farklı: ' + preview.comparison.identityChanged}
          </Text>
          {preview.comparison.changes.map(change => (
            <Text key={change.kind + ':' + change.barcode}
              testID={'draft-history-restore-change-' + change.barcode}
              style={styles.hint}>
              {(change.kind === 'ADDED' ? 'Eklenecek: ' :
                change.kind === 'REMOVED' ? 'Çıkarılacak: ' :
                change.kind === 'QUANTITY_CHANGED' ? 'Miktar değişikliği: ' :
                'Ürün kimliği değişikliği: ') +
                change.description + ' · ' + change.barcode +
                ' · ' + change.oldQuantity + ' → ' + change.newQuantity +
                (change.kind === 'IDENTITY_CHANGED'
                  ? ' · Stok kodu: ' + change.oldStockCode + ' → ' + change.newStockCode
                  : '')}
            </Text>
          ))}
          <Text style={styles.hint}>
            Önizleme fiyat, stok veya satış doğrulaması değildir. Son onayda
            taslak yeniden doğrulanır; mevcut liste o zamana kadar korunur.
          </Text>
          <Pressable testID="draft-history-preview-apply"
            accessibilityRole="button" disabled={busy}
            accessibilityLabel="Önizlenen ürün listesini geri yüklemeyi onayla"
            onPress={() => {void applyRestorePreview();}} style={styles.button}>
            <Text style={styles.buttonText}>Önizlemeyi onayla ve geri yükle</Text>
          </Pressable>
          <Pressable testID="draft-history-preview-cancel"
            accessibilityRole="button" disabled={busy}
            onPress={() => {
              if (!current() || busy || pending.current ||
                  listVersion.current !== renderedListVersion ||
                  previewRef.current !== preview) return;
              clearIntents();
              setNotice('Geri yükleme iptal edildi. Sepet korundu.');
            }}
            style={styles.button}>
            <Text style={styles.buttonText}>Vazgeç, sepeti koru</Text>
          </Pressable>
        </View>
      ) : null}
      {notice ? <Text testID="draft-history-notice"
        accessibilityLiveRegion="polite" style={styles.warning}>{notice}</Text> : null}
    </View>
  );
}
