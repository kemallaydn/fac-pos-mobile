import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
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

/**
 * Metadata-only history for a single verified actor, store and trusted terminal.
 * A selected row must be fetched with fresh server authorization and confirmed
 * before replacing the volatile basket. This is NOT an invoice or paid sale.
 */
export default function OwnDraftHistoryPanel({
  palette, baseUrl, session, store, terminalId, lines, onRestore, onDeleted,
}: Props) {
  const [history, setHistory] = useState<readonly OwnIdentityDraftSummary[] | null>(null);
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
  // Render-time identity fence. Effects may run after a retained native press.
  const latestScope = useRef({session, baseUrl, store, terminalId});
  latestScope.current = {session, baseUrl, store, terminalId};
  const linesRef = useRef(lines);
  linesRef.current = lines;
  useEffect(() => () => {generation.current++; listVersion.current++;}, []);
  useEffect(() => {
    // A preview is a transient confirmation, never a persisted local draft.
    // Invalidate in-flight restore reads when the app loses foreground.
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      generation.current++;
      pending.current = false;
      setBusy(false);
      setHistory(null);
      listVersion.current++;
      setCursors([]);
      setNotice('');
      setPreview(null);
      setConfirmed(null);
      setDeleteConfirm(null);
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    // Any bearer, user, store or terminal scope change makes previous options
    // and all in-flight replies untrusted. No cross-scope restore.
    generation.current++;
    pending.current = false;
    setBusy(false);
    setHistory(null);
    listVersion.current++;
    setCursors([]);
    setConfirmed(null);
    setDeleteConfirm(null);
    setPreview(null);
    setNotice('');
  }, [session, session.accessToken, session.user.id, session.accessTokenExpiresAt,
      session.context, store.merchantId, store.storeId, terminalId, baseUrl]);
  useEffect(() => {
    setConfirmed(null);
    setDeleteConfirm(null);
    setPreview(null);
  }, [lines]);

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
    disabled: {opacity: 0.45},
    warning: {color: palette.caution, marginTop: space.sm, lineHeight: 21},
  });

  const current = () => latestScope.current.session === session &&
    latestScope.current.baseUrl === baseUrl &&
    latestScope.current.terminalId === terminalId &&
    latestScope.current.store.merchantId === store.merchantId &&
    latestScope.current.store.storeId === store.storeId &&
    sessionHasValidScope(session) &&
    session.context.merchants.some(merchant =>
      merchant.id === store.merchantId &&
      merchant.stores.some(selected => selected.id === store.storeId));
  const scope = () => ({
    accessToken: session.accessToken, merchantId: store.merchantId,
    storeId: store.storeId, terminalId,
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
    setConfirmed(null);
    setDeleteConfirm(null);
    setPreview(null);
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

  function choose(row: OwnIdentityDraftSummary) {
    if (!current() || pending.current ||
        listVersion.current !== renderedListVersion ||
        historyRef.current !== history || !history?.includes(row)) return;
    setDeleteConfirm(null);
    setPreview(null);
    setConfirmed({row, fingerprint: JSON.stringify(linesRef.current)});
    setNotice('Bu taslak mevcut listeyi değiştirecek. Onaylamak için tekrar bas.');
  }

  /** Two separate taps bind deletion to the selected server ID and version. */
  function askDelete(row: OwnIdentityDraftSummary) {
    if (!current() || pending.current ||
        listVersion.current !== renderedListVersion ||
        historyRef.current !== history || !history?.includes(row)) return;
    setConfirmed(null);
    setPreview(null);
    // New object even for the same row: every delete prompt is a distinct intent.
    setDeleteConfirm({...row});
    setNotice('Bu kayıtlı taslak kalıcı olarak silinecek. Sepet korunacak. Onayla.');
  }

  async function deleteSelected() {
    if (pending.current || !current() || !deleteConfirm ||
        deleteConfirmRef.current !== deleteConfirm ||
        historyRef.current !== history || !history?.some(row =>
          row.draftId === deleteConfirm.draftId && row.version === deleteConfirm.version)) return;
    const row = deleteConfirm;
    const token = ++generation.current;
    pending.current = true;
    setBusy(true);
    setDeleteConfirm(null);
    setPreview(null);
    setNotice('');
    try {
      await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .deleteIdentityDraft({...scope(), draftId: row.draftId, expectedVersion: row.version});
      if (token !== generation.current || !current()) return;
      setHistory(null);
      setCursors([]);
      setNotice('Taslak silindi. Güncel liste için yeniden listele. Sepet korundu.');
      onDeleted?.(row.draftId);
    } catch (error) {
      if (token === generation.current && current()) {
        // Lost DELETE response is ambiguous. Never automatically retry or
        // claim the server deleted anything; force a new history read.
        setHistory(null);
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
    if (pending.current || !current() || !confirmed ||
        confirmedRef.current !== confirmed ||
        historyRef.current !== history || !history?.includes(confirmed.row)) return;
    const {row, fingerprint} = confirmed;
    if (fingerprint !== JSON.stringify(linesRef.current)) {
      setConfirmed(null);
      setNotice('Ürün listesi değişti. Taslağı tekrar seç.');
      return;
    }
    const token = ++generation.current;
    pending.current = true;
    setBusy(true);
    setConfirmed(null);
    setDeleteConfirm(null);
    setPreview(null);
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
      setPreview({row, snapshot: restored, fingerprint, comparison});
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
    if (!preview || !current() || pending.current || previewRef.current !== preview) return;
    const {row, snapshot, fingerprint} = preview;
    if (fingerprint !== JSON.stringify(linesRef.current)) {
      setPreview(null);
      setNotice('Ürün listesi değişti. Önizleme geçersiz; taslağı yeniden seç.');
      return;
    }
    const token = ++generation.current;
    pending.current = true;
    setBusy(true);
    setPreview(null); // Second tap cannot apply or submit twice.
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
      {history?.map(row => (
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
        <Pressable
          testID="draft-history-delete-confirm" accessibilityRole="button"
          accessibilityLabel="Taslağı kalıcı silmeyi onayla" disabled={busy}
          onPress={() => {void deleteSelected();}} style={styles.button}>
          <Text style={styles.warning}>Kalıcı silmeyi onayla</Text>
        </Pressable>
      ) : null}
      {confirmed ? (
        <Pressable
          testID="draft-history-confirm" accessibilityRole="button"
          disabled={busy} onPress={() => {void restoreSelected();}}
          style={styles.button}>
          <Text style={styles.buttonText}>Seçili taslağı yüklemeyi onayla</Text>
        </Pressable>
      ) : null}
      {preview ? (
        <View testID="draft-history-restore-preview">
          <Text style={styles.title}>Geri yükleme önizlemesi · UNPRICED</Text>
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
              if (!current() || previewRef.current !== preview) return;
              setPreview(null);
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
