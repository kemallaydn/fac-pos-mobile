import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalProductAdminDetail,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';

type Props = Readonly<{
  palette: PosPalette;
  baseUrl: string;
  session: PosSessionSnapshot;
  merchantId: string;
  storeId: string;
  productId: string;
  /** Immutable aliases already known from the selected authorized list row.
   * Negative-only guard, not current authoritative count or permission. */
  knownBarcodes?: readonly string[];
  onCancel?: () => void;
  onApplied?: (action: 'rename' | 'disable' | 'barcode') => void;
}>;
type Scope = Readonly<{
  bearer: string; expiresAt: string; userId: string;
  merchantId: string; storeId: string; productId: string;
  baseUrl: string; role: string;
  session: PosSessionSnapshot; context: PosSessionSnapshot['context'];
}>;
type Current<T> = Readonly<{scope: Scope; value: T}>;

/** An identity-only admin editor. Current server version is mandatory for writes. */
export default function InternalProductMutationPanel({
  palette, baseUrl, session, merchantId, storeId, productId,
  knownBarcodes, onCancel, onApplied,
}: Props) {
  const role = session.context.merchants.find(m => m.id === merchantId)?.role ?? 'UNKNOWN';
  const next: Scope = {
    bearer: session.accessToken, expiresAt: session.accessTokenExpiresAt,
    userId: session.user.id, merchantId, storeId, productId,
    baseUrl, role, session, context: session.context,
  };
  const scopeRef = useRef<Scope>(next);
  const old = scopeRef.current;
  if (old.bearer !== next.bearer || old.expiresAt !== next.expiresAt ||
      old.userId !== next.userId || old.merchantId !== next.merchantId ||
      old.storeId !== next.storeId || old.productId !== next.productId ||
      old.baseUrl !== next.baseUrl || old.role !== next.role ||
      old.context !== next.context || old.session !== next.session) {
    scopeRef.current = next;
  }
  const bound = scopeRef.current;
  const [detail, setDetail] = useState<Current<InternalProductAdminDetail> | null>(null);
  const [draft, setDraft] = useState<Current<string> | null>(null);
  const [barcodeDraft, setBarcodeDraft] = useState<Current<string> | null>(null);
  const [notice, setNotice] = useState<Current<string> | null>(null);
  const [confirmation, setConfirmation] = useState<Current<number> | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const unknownOutcome = useRef(false);
  const epoch = useRef(0);

  const allowed = () => {
    const merchant = session.context.merchants.find(m => m.id === merchantId);
    return sessionHasValidScope(session) &&
      (merchant?.role === 'OWNER' || merchant?.role === 'MANAGER') &&
      merchant.stores.some(store => store.id === storeId);
  };
  const current = () => scopeRef.current === bound && allowed() &&
    session.accessToken === bound.bearer &&
    session.accessTokenExpiresAt === bound.expiresAt &&
    session.user.id === bound.userId &&
    session.context.merchants.find(m => m.id === merchantId)?.role === bound.role;
  const reset = () => {
    epoch.current++;
    pending.current = false;
    unknownOutcome.current = false;
    setDetail(null);
    setDraft(null);
    setBarcodeDraft(null);
    setNotice(null);
    setConfirmation(null);
    setBusy(false);
  };

  useEffect(() => {
    reset();
  }, [session, session.context, session.user.id, session.accessToken,
      session.accessTokenExpiresAt, baseUrl, merchantId, storeId, productId, role]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      scopeRef.current = {...scopeRef.current};
      reset();
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => () => {
    epoch.current++;
    scopeRef.current = {...scopeRef.current};
  }, []);

  if (!allowed()) return null;
  const visibleDetail = detail?.scope === bound ? detail.value : null;
  const editedText = draft?.scope === bound ? draft.value : '';
  const newBarcode = barcodeDraft?.scope === bound ? barcodeDraft.value : '';
  const validBarcode = /^[A-Za-z0-9._-]{1,64}$/.test(newBarcode);
  const visibleNotice = notice?.scope === bound ? notice.value : '';
  const confirmedVersion = confirmation?.scope === bound ? confirmation.value : null;
  const validName = editedText.length > 0 && editedText.length <= 200 &&
    editedText.trim() === editedText && !/[\u0000-\u001f\u007f]/.test(editedText);
  const canRename = !busy && !pending.current && !unknownOutcome.current &&
    visibleDetail !== null && visibleDetail.active && validName &&
    editedText !== visibleDetail.description;
  const canDisable = !busy && !pending.current && !unknownOutcome.current &&
    visibleDetail !== null && visibleDetail.active;
  const barcodeLimitReached = (knownBarcodes?.length ?? 0) >= 200;
  const duplicateBarcode = knownBarcodes?.includes(newBarcode) ?? false;
  const canAddBarcode = canDisable && validBarcode && !barcodeLimitReached && !duplicateBarcode;
  const styles = StyleSheet.create({
    box: {backgroundColor: palette.surface, borderColor: palette.border,
      borderWidth: 1, borderRadius: 16, padding: space.lg, marginTop: space.md},
    title: {fontWeight: '800', fontSize: 17, color: palette.ink},
    info: {fontSize: 14, lineHeight: 21, color: palette.muted, marginTop: space.sm},
    label: {fontWeight: '700', fontSize: 14, color: palette.ink, marginTop: space.md},
    input: {minHeight: layoutTokens.minTouchTarget, marginTop: space.xs,
      borderColor: palette.border, borderWidth: 1, backgroundColor: palette.canvas,
      borderRadius: 10, fontSize: 16, color: palette.ink, paddingHorizontal: space.md},
    button: {minHeight: layoutTokens.minTouchTarget, borderWidth: 1,
      borderColor: palette.border, backgroundColor: palette.surfaceAlt,
      borderRadius: 10, paddingHorizontal: space.md,
      justifyContent: 'center', alignItems: 'center', marginTop: space.md},
    labelButton: {color: palette.ink, fontWeight: '800', fontSize: 15},
    danger: {borderColor: palette.caution},
    disabled: {opacity: 0.45},
    notice: {color: palette.caution, fontSize: 14, lineHeight: 21, marginTop: space.md},
  });
  function client() {
    return createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000});
  }
  function message(error: unknown, action?: 'rename' | 'disable' | 'barcode'): string {
    if (!(error instanceof PosApiFailure)) return 'İşlem sonucu doğrulanamadı; sunucudan yeniden kontrol et.';
    if (error.kind === 'UNAUTHORIZED') return 'Oturum sona erdi, yeniden giriş gerekiyor.';
    if (error.kind === 'FORBIDDEN') return 'Bu ürün için yönetici yetkin yok.';
    if (error.kind === 'HTTP_ERROR' && error.status === 409) {
      return action === 'barcode'
        ? 'Barkod zaten kullanımda, ürün değişmiş veya barkod sınırı dolmuş olabilir. Ürün listesini ve güncel sürümü yeniden getir.'
        : 'Ürün başka bir oturumda değişmiş. Yeniden sürüm getir.';
    }
    if (error.kind === 'HTTP_ERROR' && error.status === 404) {
      return 'Ürün artık aktif değil veya dahili yönetim sunucuda kapalı.';
    }
    if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE' ||
        error.kind === 'INVALID_RESPONSE') {
      return 'İşlem sonucu belirsiz. Sunucudan güncel sürümü okumadan tekrar gönderme.';
    }
    return 'Ürün yönetimi başarısız. Sunucudan güncel durumu kontrol et.';
  }

  async function refresh() {
    if (!current() || pending.current) return;
    const ticket = bound;
    const task = ++epoch.current;
    pending.current = true;
    setBusy(true);
    setDetail(null);
    setDraft(null);
    setConfirmation(null);
    setNotice(null);
    try {
      const value = await client().getInternalProductAdmin({
        accessToken: ticket.bearer, merchantId, storeId, productId,
      });
      if (task !== epoch.current || !current() || scopeRef.current !== ticket) return;
      unknownOutcome.current = false;
      setDetail({scope: ticket, value});
      setDraft({scope: ticket, value: value.description});
      setBarcodeDraft(null);
    } catch (error) {
      if (task !== epoch.current || !current() || scopeRef.current !== ticket) return;
      // A read-only request may be retried manually, but never unlock a
      // potentially committed mutation until a verified active row is read.
      setNotice({scope: ticket, value: message(error)});
    } finally {
      if (task === epoch.current && current() && scopeRef.current === ticket) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  function edit(value: string) {
    if (!current() || !visibleDetail || pending.current || unknownOutcome.current) return;
    setDraft({scope: bound, value});
    setConfirmation(null);
    setNotice(null);
  }

  function editBarcode(value: string) {
    if (!current() || !visibleDetail || pending.current || unknownOutcome.current || barcodeLimitReached) return;
    setBarcodeDraft({scope: bound, value});
    setConfirmation(null);
    setNotice(null);
  }

  async function mutate(action: 'rename' | 'disable' | 'barcode') {
    if (!current() || pending.current || unknownOutcome.current || !visibleDetail ||
        (action === 'rename' && !canRename) ||
        (action === 'barcode' && !canAddBarcode) ||
        (action === 'disable' && (!canDisable ||
          confirmedVersion !== visibleDetail.version))) return;
    const ticket = bound;
    const target = visibleDetail;
    const description = editedText;
    const barcode = newBarcode;
    const task = ++epoch.current;
    pending.current = true;
    setBusy(true);
    setConfirmation(null);
    setNotice(null);
    try {
      const payload = {
        accessToken: ticket.bearer, merchantId, storeId,
        productId, expectedVersion: target.version,
      };
      const result = action === 'rename'
        ? await client().renameInternalProduct({...payload, description})
        : action === 'barcode'
          ? await client().addInternalProductBarcode({...payload, barcode})
          : await client().disableInternalProduct(payload);
      if (task !== epoch.current || !current() || scopeRef.current !== ticket) return;
      unknownOutcome.current = false;
      setDetail({scope: ticket, value: result});
      setDraft({scope: ticket, value: result.description});
      setBarcodeDraft(null);
      setNotice({scope: ticket, value: action === 'rename'
        ? 'Açıklama güncellendi; fiyat ve stok değişmedi.'
        : action === 'barcode'
          ? 'Yeni barkod eklendi; ürün listesini yeniden getir.'
          : 'Ürün pasife alındı. SKU ve barkod başka ürüne atanamaz.'});
      onApplied?.(action);
    } catch (error) {
      if (task !== epoch.current || !current() || scopeRef.current !== ticket) return;
      unknownOutcome.current = true;
      setDetail(null);
      setDraft(null);
      setNotice({scope: ticket, value: message(error, action)});
    } finally {
      if (task === epoch.current && current() && scopeRef.current === ticket) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <View testID="internal-product-mutation" style={styles.box}>
      <Text style={styles.title}>Ürün yönetimi</Text>
      <Text style={styles.info}>
        Sunucudan güncel sürüm okunmadan düzenleme veya pasife alma yapılamaz.
        Bu işlem fiyat, stok, KDV veya satış yetkisi oluşturmaz.
      </Text>
      <Pressable testID="internal-product-version-refresh" accessibilityRole="button"
        accessibilityLabel="Ürün sürümünü sunucudan getir"
        accessibilityState={{disabled:busy}} disabled={busy}
        style={[styles.button, busy && styles.disabled]}
        onPress={() => {void refresh();}}>
        <Text style={styles.labelButton}>{busy ? 'İşleniyor…' : 'Güncel ürün sürümünü getir'}</Text>
      </Pressable>
      {visibleDetail ? (
        <>
          <Text testID="internal-product-current-version" style={styles.info}>
            SKU: {visibleDetail.sku} · Sürüm: {visibleDetail.version}
          </Text>
          <Text style={styles.label}>Ürün açıklaması</Text>
          <TextInput testID="internal-product-edit-description"
            accessibilityLabel="Güncel ürün açıklaması"
            value={editedText} onChangeText={edit} maxLength={200}
            autoCorrect={false} style={styles.input}/>
          <Pressable testID="internal-product-rename-submit"
            accessibilityRole="button" accessibilityLabel="Ürün açıklamasını kaydet"
            accessibilityState={{disabled:!canRename}} disabled={!canRename}
            style={[styles.button,!canRename && styles.disabled]}
            onPress={() => {void mutate('rename');}}>
            <Text style={styles.labelButton}>Açıklamayı kaydet</Text>
          </Pressable>
          <Text style={styles.label}>Ek ürün barkodu</Text>
          {knownBarcodes !== undefined ? (
            <Text testID="internal-product-barcode-count" style={styles.info}>
              {'Son listede: ' + knownBarcodes.length + ' / 200 barkod. Güncel sınırı sunucu denetler.'}
            </Text>
          ) : null}
          {barcodeLimitReached ? (
            <Text testID="internal-product-barcode-limit" style={styles.notice}>
              Barkod sınırı dolu. Yeni barkod eklenemez.
            </Text>
          ) : duplicateBarcode ? (
            <Text testID="internal-product-barcode-duplicate" style={styles.notice}>
              Bu barkod zaten bu üründe kayıtlı.
            </Text>
          ) : null}
          <TextInput testID="internal-product-add-barcode-input"
            accessibilityLabel="Mevcut ürüne yeni barkod"
            autoCapitalize="none" autoCorrect={false} maxLength={64}
            editable={!barcodeLimitReached && !busy}
            value={newBarcode} onChangeText={editBarcode} style={styles.input}/>
          <Pressable testID="internal-product-add-barcode-submit"
            accessibilityRole="button" accessibilityLabel="Ürüne ek barkod kaydet"
            accessibilityState={{disabled:!canAddBarcode}} disabled={!canAddBarcode}
            style={[styles.button,!canAddBarcode && styles.disabled]}
            onPress={() => {void mutate('barcode');}}>
            <Text style={styles.labelButton}>Ek barkodu kaydet</Text>
          </Pressable>
          <Pressable testID="internal-product-disable-ask"
            accessibilityRole="button" accessibilityLabel="Ürünü pasife alma işlemini başlat"
            accessibilityState={{disabled:!canDisable}} disabled={!canDisable}
            style={[styles.button,styles.danger,!canDisable && styles.disabled]}
            onPress={() => {
              if (current() && canDisable) {
                setConfirmation({scope:bound,value:visibleDetail.version});
              }
            }}>
            <Text style={styles.labelButton}>Ürünü pasife al</Text>
          </Pressable>
          {confirmedVersion === visibleDetail.version ? (
            <>
              <Text testID="internal-product-disable-warning" style={styles.notice}>
                Ürün pasife alınacak. SKU ve barkodlar ayrılmış kalır, tekrar etkinleştirilemez.
              </Text>
              <Pressable testID="internal-product-disable-confirm"
                accessibilityRole="button" accessibilityLabel="Ürünü kesin olarak pasife al"
                accessibilityState={{disabled:!canDisable}} disabled={!canDisable}
                style={[styles.button,styles.danger,!canDisable && styles.disabled]}
                onPress={() => {void mutate('disable');}}>
                <Text style={styles.labelButton}>Evet, ürünü pasife al</Text>
              </Pressable>
              <Pressable testID="internal-product-disable-cancel"
                accessibilityRole="button" accessibilityLabel="Pasife almayı iptal et"
                style={styles.button}
                onPress={() => {if (current()) setConfirmation(null);}}>
                <Text style={styles.labelButton}>İptal et</Text>
              </Pressable>
            </>
          ) : null}
        </>
      ) : null}
      {visibleNotice ? (
        <Text testID="internal-product-mutation-notice"
          accessibilityLiveRegion="polite" style={styles.notice}>{visibleNotice}</Text>
      ) : null}
      <Pressable testID="internal-product-mutation-close"
        accessibilityRole="button" accessibilityLabel="Ürün yönetimini kapat"
        style={styles.button}
        onPress={() => {if (current() && !pending.current) onCancel?.();}}>
        <Text style={styles.labelButton}>Kapat</Text>
      </Pressable>
    </View>
  );
}
