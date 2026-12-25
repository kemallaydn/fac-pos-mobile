import React, {useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, MAX_IDENTITY_DRAFT_VERSION, PosApiFailure, type IdentityDraftSnapshot,
} from '../../infrastructure/http/PosApiClient';
import {acknowledgedCashierDraft,type CashierDraftEvidence} from '../cashier/cashierDraftEvidence';
import type {CatalogDraftLine} from './catalogDraftModel';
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
  onReplace(lines: CatalogDraftLine[]): void;
  /** Selected, independently fetched historical draft. Keeps next save on its actual ID/version. */
  adoptedDraft?: IdentityDraftSnapshot | null;
  deletedDraftId?: string | null;
  onDraftEvidence?(value:CashierDraftEvidence|null):void;
}>;

type RestoreIntent = Readonly<{fingerprint: string}>;

function explain(error: unknown): string {
  if (error instanceof PosApiFailure) {
    if (error.status === 404) return 'Bu kullanıcı ve terminal için kayıtlı taslak yok.';
    if (error.status === 409) return 'Taslak başka bir yerde değişti. Önce son sürümü yükle.';
    if (error.kind === 'UNAUTHORIZED') return 'Oturum süresi doldu. Tekrar giriş yap.';
    if (error.kind === 'FORBIDDEN') return 'Bu mağaza veya terminalde taslak yetkin bulunmuyor.';
    if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE') {
      return 'Sunucu yanıtı alınamadı. Kaydetme sonucu belirsiz, otomatik tekrar göndermiyoruz.';
    }
  }
  return 'Taslak işlemi doğrulanamadı; mevcut liste korunuyor.';
}

/** Remote identity metadata, NEVER financial checkout or offline journal. */
export default function IdentityDraftPanel({
  palette, baseUrl, session, store, terminalId, lines, onReplace, adoptedDraft,
  deletedDraftId,onDraftEvidence,
}: Props) {
  const [saved, setSaved] = useState<IdentityDraftSnapshot | null>(null);
  // Compare against the exact last server-acknowledged product list, not
  // a local optimistic change. NEVER show "saved" on timeout or conflict.
  const [acknowledgedLines, setAcknowledgedLines] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [restoreIntent, setRestoreIntent] = useState<RestoreIntent | null>(null);
  const [notice, setNotice] = useState('');
  const evidenceCallback=useRef(onDraftEvidence);evidenceCallback.current=onDraftEvidence;
  const generation = useRef(0);
  // Publish a new action epoch even when a request settles in one React batch.
  const [renderedGeneration, setRenderedGeneration] = useState(0);
  const pending = useRef(false);
  // Fence old native events before they can issue HTTP with a prior JWT.
  const latestScope = useRef({session, baseUrl, store, terminalId});
  latestScope.current = {session, baseUrl, store, terminalId};
  // Exact unique intent, not just equal basket JSON, fences native closures.
  const restoreIntentRef = useRef(restoreIntent);
  restoreIntentRef.current = restoreIntent;
  const linesRef = useRef(lines);
  linesRef.current = lines;
  useEffect(() => () => {generation.current++;}, []);
  useEffect(() => {
    // Scope changed: an earlier request may never resolve. Do not carry its
    // pending lock or server-acknowledged draft into a replacement operator.
    setRenderedGeneration(++generation.current);
    pending.current = false;
    restoreIntentRef.current = null;
    setBusy(false);
    setRestoreIntent(null);
    setSaved(null);
    setAcknowledgedLines(null);
    evidenceCallback.current?.(null);
    setNotice('');
  }, [session.accessToken, session.user.id, session.accessTokenExpiresAt,
      session.context, store.merchantId, store.storeId, terminalId, baseUrl]);
  useEffect(() => {
    // A changed cart invalidates an earlier overwrite confirmation.
    restoreIntentRef.current = null;
    setRestoreIntent(null);
  }, [lines]);
  useEffect(() => {
    if (!adoptedDraft || !sessionHasValidScope(session) ||
        adoptedDraft.merchantId !== store.merchantId ||
        adoptedDraft.storeId !== store.storeId ||
        adoptedDraft.terminalId !== terminalId) return;
    // Cancel old save/recent-restore callbacks; acknowledge exactly what the
    // separately verified by-id historical restore returned.
    setRenderedGeneration(++generation.current);
    pending.current = false;
    restoreIntentRef.current = null;
    setBusy(false);
    setRestoreIntent(null);
    setSaved(adoptedDraft);
    setAcknowledgedLines(JSON.stringify(adoptedDraft.items));
    evidenceCallback.current?.(acknowledgedCashierDraft(adoptedDraft));
    setNotice('Seçili taslak açıldı. Sonraki kaydetme bu taslağın sürümünü günceller.');
  }, [adoptedDraft, session, store.merchantId, store.storeId, terminalId]);

  useEffect(() => {
    if (deletedDraftId && saved?.draftId === deletedDraftId) {
      setRenderedGeneration(++generation.current);
      pending.current = false;
      setBusy(false);
      setSaved(null);
      setAcknowledgedLines(null);
      evidenceCallback.current?.(null);
      restoreIntentRef.current = null;
      setRestoreIntent(null);
      setNotice('Kayıtlı taslak silindi. Sepet korundu; yeni kaydet yeni kayıt oluşturur.');
    }
  }, [deletedDraftId, saved?.draftId]);

  const s = StyleSheet.create({
    card: {
      backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1,
      borderRadius: 16, padding: space.lg, marginTop: space.lg,
    },
    title: {fontSize: 18, fontWeight: '800', color: palette.ink},
    caption: {marginTop: space.sm, color: palette.muted, lineHeight: 21},
    warning: {
      color: palette.caution, backgroundColor: palette.cautionSoft,
      padding: space.md, borderRadius: 10, marginTop: space.md, lineHeight: 21,
    },
    button: {
      minHeight: layoutTokens.minTouchTarget, justifyContent: 'center',
      alignItems: 'center', borderRadius: 10, borderWidth: 1,
      borderColor: palette.border, backgroundColor: palette.surfaceAlt,
      paddingHorizontal: space.md, marginTop: space.md,
    },
    buttonText: {color: palette.ink, fontSize: 15, fontWeight: '700'},
    disabled: {opacity: 0.45},
  });

  // A retained native callback must use the actor and store that were
  // rendered, even if a caller mutates either object before a rerender.
  const bearer = session.accessToken;
  const expiresAt = session.accessTokenExpiresAt;
  const actorId = session.user.id;
  const context = session.context;
  const merchantId = store.merchantId;
  const storeId = store.storeId;
  const current = () => session.accessToken === bearer &&
    session.accessTokenExpiresAt === expiresAt && session.user.id === actorId &&
    session.context === context && store.merchantId === merchantId &&
    store.storeId === storeId && latestScope.current.session === session &&
    latestScope.current.baseUrl === baseUrl &&
    latestScope.current.terminalId === terminalId &&
    latestScope.current.store.merchantId === store.merchantId &&
    latestScope.current.store.storeId === store.storeId &&
    sessionHasValidScope(session) &&
    session.context.merchants.some(m =>
      m.id === store.merchantId && m.stores.some(row => row.id === store.storeId));
  const scope = () => ({
    accessToken: bearer, merchantId, storeId, terminalId,
  });
  const matchesSaved = saved && saved.merchantId === store.merchantId &&
    saved.storeId === store.storeId && saved.terminalId === terminalId;

  const revisionExhausted = !!matchesSaved && saved!.version >= MAX_IDENTITY_DRAFT_VERSION;

  async function save(createSeparate = false) {
    if (pending.current || busy || !current() ||
        generation.current !== renderedGeneration || linesRef.current.length === 0 ||
        (!createSeparate && revisionExhausted)) return;
    const id = ++generation.current;
    pending.current = true;
    setRenderedGeneration(id);
    setBusy(true);
    restoreIntentRef.current = null;
    setRestoreIntent(null);
    setNotice('');
    onDraftEvidence?.({kind:'CHECKING'});
    const captured = linesRef.current.map(item => ({...item}));
    try {
      const result = await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .saveIdentityDraft({
          ...scope(), lines: captured,
          ...(matchesSaved && !createSeparate ? {
            draftId: saved!.draftId, expectedVersion: saved!.version,
          } : {}),
        });
      if (id !== generation.current || !current()) return;
      setSaved(result);
      setAcknowledgedLines(JSON.stringify(result.items));
      onDraftEvidence?.(acknowledgedCashierDraft(result));
      const changedDuringSave = JSON.stringify(linesRef.current) !== JSON.stringify(captured);
      setNotice(changedDuringSave
        ? 'Önceki liste sürümü kaydedildi; yerel liste değişti. Yeniden kaydet.'
        : createSeparate
          ? 'Yeni fiyatsız taslak oluşturuldu. Eski taslak korunuyor.'
          : 'Ürün taslağı sunucuya kaydedildi. Bu işlem satış veya ödeme değildir.');
    } catch (error) {
      if (id === generation.current && current()) {
        onDraftEvidence?.({kind:'UNVERIFIED'});setNotice(explain(error));
      }
    } finally {
      if (id === generation.current && current()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  async function restore(expectedIntent: RestoreIntent | null) {
    if (pending.current || busy || !current() ||
        generation.current !== renderedGeneration) return;
    const fingerprint = JSON.stringify(linesRef.current);
    if (linesRef.current.length > 0) {
      if (!expectedIntent) {
        // Old first-tap handlers cannot consume an already-open confirmation.
        if (restoreIntentRef.current) return;
        const intent: RestoreIntent = {fingerprint};
        restoreIntentRef.current = intent; // Synchronous double-tap fence.
        setRestoreIntent(intent);
        setNotice('Mevcut ürün listen değişecek. Onaylamak için geri yüklemeye tekrar bas.');
        return;
      }
      // Equal basket content does not mean the operator approved THIS intent.
      if (restoreIntentRef.current !== expectedIntent ||
          expectedIntent.fingerprint !== fingerprint) return;
    } else if (expectedIntent || restoreIntentRef.current) {
      // A stale confirmation cannot trigger a one-tap empty basket restore.
      return;
    }
    const id = ++generation.current;
    pending.current = true;
    setRenderedGeneration(id);
    setBusy(true);
    setNotice('');
    restoreIntentRef.current = null;
    setRestoreIntent(null);
    onDraftEvidence?.({kind:'CHECKING'});
    try {
      const result = await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .recentIdentityDraft(scope());
      if (id !== generation.current || !current()) return;
      if (JSON.stringify(linesRef.current) !== fingerprint) {
        onDraftEvidence?.({kind:'UNVERIFIED'});
        setNotice('Liste geri yükleme sırasında değişti; yeni ürünlerin korunması için geri yükleme iptal edildi.');
        return;
      }
      setSaved(result);
      setAcknowledgedLines(JSON.stringify(result.items));
      onReplace(result.items.map(item => ({
        barcode: item.barcode, stockCode: item.stockCode,
        description: item.description, quantity: item.quantity,
      })));
      onDraftEvidence?.(acknowledgedCashierDraft(result));
      setNotice('Son fiyatsız ürün taslağı geri yüklendi. Fiyat ve stok yeniden doğrulanmalı.');
    } catch (error) {
      if (id === generation.current && current()) {
        onDraftEvidence?.({kind:'UNVERIFIED'});setNotice(explain(error));
      }
    } finally {
      if (id === generation.current && current()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  const dirty = matchesSaved && acknowledgedLines !== null &&
    JSON.stringify(lines) !== acknowledgedLines;
  const canSave = current() && !busy && lines.length > 0;
  const canUpdate = canSave && !revisionExhausted;
  const canRestore = current() && !busy;

  return (
    <View style={s.card} testID="identity-draft-panel">
      <Text style={s.title}>Ürün taslağı</Text>
      <Text style={s.caption}>
        Listeyi sunucuda sakla veya bu kullanıcı ve terminalin son taslağını geri yükle.
        Oturum, fiyat, stok veya tahsilat yetkisi saklanmaz.
      </Text>
      {saved && matchesSaved && (
        <>
          <Text testID="identity-draft-version" style={s.caption}>
            {'Taslak sürümü: ' + saved.version + ' · UNPRICED'}
          </Text>
          <Text
            testID="identity-draft-save-status"
            accessibilityLiveRegion="polite"
            style={dirty ? s.warning : s.caption}>
            {dirty
              ? 'Kaydedilmemiş ürün değişiklikleri var. Son sunucu sürümü ayrı saklanıyor.'
              : 'Ürün listesi son kaydedilen sunucu sürümüyle aynı.'}
          </Text>
        </>
      )}
      {revisionExhausted && (
        <Text testID="identity-draft-revision-exhausted" accessibilityLiveRegion="polite"
          style={s.warning}>
          Bu taslak son sürümüne ulaştı. Eski taslağı koruyarak farklı kaydet.
        </Text>
      )}
      <Pressable
        testID="identity-draft-save" accessibilityRole="button"
        accessibilityState={{disabled: !canUpdate}} disabled={!canUpdate}
        onPress={() => {if (canUpdate) void save();}}
        style={[s.button, !canUpdate && s.disabled]}>
        <Text style={s.buttonText}>{busy ? 'İşleniyor…' : 'Taslağı kaydet'}</Text>
      </Pressable>
      <Pressable
        testID="identity-draft-save-as" accessibilityRole="button"
        accessibilityLabel="Yeni taslak olarak farklı kaydet"
        accessibilityHint="Önceki kayıtlı taslağı değiştirmeden yeni bir taslak oluşturur"
        accessibilityState={{disabled: !canSave}} disabled={!canSave}
        onPress={() => {if (canSave) void save(true);}}
        style={[s.button, !canSave && s.disabled]}>
        <Text style={s.buttonText}>Farklı kaydet: yeni taslak oluştur</Text>
      </Pressable>
      <Pressable
        testID="identity-draft-restore" accessibilityRole="button"
        accessibilityState={{disabled: !canRestore}} disabled={!canRestore}
        onPress={() => {if (canRestore) void restore(restoreIntent);}}
        style={[s.button, !canRestore && s.disabled]}>
        <Text style={s.buttonText}>
          {restoreIntent ? 'Listeyi değiştirip geri yükle' : 'Son taslağı geri yükle'}
        </Text>
      </Pressable>
      {!!notice && (
        <Text testID="identity-draft-notice" accessibilityLiveRegion="polite"
          style={s.warning}>{notice}</Text>
      )}
    </View>
  );
}
