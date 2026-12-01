import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalRegisteredProduct,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';

type Props = Readonly<{
  palette: PosPalette;
  baseUrl: string;
  session: PosSessionSnapshot;
  merchantId: string;
  storeId: string;
}>;

type Form = Readonly<{sku: string; description: string; barcode: string}>;
type Scope = Readonly<{
  bearer: string; userId: string; merchantId: string; storeId: string;
  baseUrl: string; role: string;
}>;
const EMPTY: Form = Object.freeze({sku: '', description: '', barcode: ''});
const CODE = /^[A-Za-z0-9._-]{1,64}$/;

/**
 * An optional administrative identity-only write, NOT a price/store stock/
 * quote/checkout action. Backend feature gate is OFF by default.
 */
export default function InternalProductAdminPanel({
  palette, baseUrl, session, merchantId, storeId,
}: Props) {
  const merchant = session.context.merchants.find(m => m.id === merchantId);
  const role = merchant?.role ?? 'UNKNOWN';
  const next: Scope = {
    bearer: session.accessToken, userId: session.user.id,
    merchantId, storeId, baseUrl, role,
  };
  const scopeRef = useRef<Scope>(next);
  const old = scopeRef.current;
  if (old.bearer !== next.bearer || old.userId !== next.userId ||
      old.merchantId !== next.merchantId || old.storeId !== next.storeId ||
      old.baseUrl !== next.baseUrl || old.role !== next.role) {
    scopeRef.current = next;
  }
  const bound = scopeRef.current;
  const [form, setForm] = useState<Form>(EMPTY);
  const [formScope, setFormScope] = useState<Scope>(bound);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Readonly<{scope: Scope; text: string}> | null>(null);
  const [saved, setSaved] = useState<Readonly<{scope: Scope; item: InternalRegisteredProduct}> | null>(null);
  const inFlight = useRef(false);
  const uncertain = useRef(false);
  const submitted = useRef<string | null>(null);
  const allowed = () => {
    const liveMerchant = session.context.merchants.find(m => m.id === merchantId);
    return sessionHasValidScope(session) &&
      (liveMerchant?.role === 'OWNER' || liveMerchant?.role === 'MANAGER') &&
      liveMerchant.stores.some(store => store.id === storeId);
  };
  // Capture the bearer and role by value. Reused session objects may be
  // mutated in place before React re-renders; old writes/results still revoke.
  const current = () => scopeRef.current === bound && allowed() &&
    session.accessToken === bound.bearer &&
    session.user.id === bound.userId &&
    session.context.merchants.find(m => m.id === merchantId)?.role === bound.role;

  useEffect(() => {
    // A-B-A scope changes must never revive a previous response.
    inFlight.current = false;
    uncertain.current = false;
    submitted.current = null;
    setForm(EMPTY);
    setFormScope(scopeRef.current);
    setBusy(false);
    setSaved(null);
    setNotice(null);
  }, [session, session.accessToken, session.accessTokenExpiresAt,
      session.context, session.user.id, baseUrl, merchantId, storeId, role]);

  useEffect(() => {
    const listener = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') return;
      scopeRef.current = {...scopeRef.current};
      inFlight.current = false;
      uncertain.current = false;
      submitted.current = null;
      setForm(EMPTY);
      setFormScope(scopeRef.current);
      setBusy(false);
      setSaved(null);
      setNotice(null);
    });
    return () => listener.remove();
  }, []);
  useEffect(() => () => {scopeRef.current = {...scopeRef.current};}, []);

  if (!allowed()) return null;
  const visible = formScope === bound ? form : EMPTY;
  const visibleSaved = saved?.scope === bound ? saved.item : null;
  const visibleNotice = notice?.scope === bound ? notice.text : '';
  const valid = CODE.test(visible.sku) && CODE.test(visible.barcode) &&
    !!visible.description && visible.description.length <= 200 &&
    visible.description === visible.description.trim() &&
    !/[\u0000-\u001f\u007f]/.test(visible.description);
  const fingerprint = JSON.stringify(visible);
  const disabled = busy || !valid || uncertain.current || submitted.current === fingerprint;
  const styles = StyleSheet.create({
    card: {padding: space.lg, marginTop: space.lg, borderRadius: 16,
      borderWidth: 1, borderColor: palette.border, backgroundColor: palette.surface},
    heading: {fontWeight: '800', fontSize: 18, color: palette.ink},
    hint: {fontSize: 14, color: palette.muted, marginTop: space.sm, lineHeight: 22},
    fieldLabel: {fontSize: 14, fontWeight: '700', color: palette.ink, marginTop: space.md},
    input: {minHeight: layoutTokens.minTouchTarget, marginTop: space.xs, paddingHorizontal: space.md,
      borderWidth: 1, borderRadius: 10, borderColor: palette.border, color: palette.ink,
      backgroundColor: palette.canvas, fontSize: 16},
    button: {minHeight: layoutTokens.minTouchTarget, marginTop: space.lg, borderRadius: 10,
      backgroundColor: palette.accentSoft, borderWidth: 1, borderColor: palette.accent,
      alignItems: 'center', justifyContent: 'center', padding: space.md},
    buttonDisabled: {opacity: 0.5},
    buttonText: {color: palette.ink, fontWeight: '800', fontSize: 15},
    notice: {color: palette.caution, marginTop: space.md, lineHeight: 21},
    success: {color: palette.ink, marginTop: space.md, fontWeight: '700'},
  });

  function edit(field: keyof Form, value: string) {
    if (!current() || inFlight.current || uncertain.current) return;
    setForm(previous => ({...(formScope === bound ? previous : EMPTY), [field]: value}));
    setFormScope(bound);
    setSaved(null);
    setNotice(null);
    submitted.current = null;
  }

  async function submit() {
    if (!current() || disabled || inFlight.current || uncertain.current ||
        submitted.current === fingerprint) return;
    const request = visible;
    const ticket = bound;
    inFlight.current = true;
    submitted.current = fingerprint; // Prevent re-sending identical write.
    setBusy(true);
    setNotice(null);
    setSaved(null);
    try {
      const item = await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .registerInternalProduct({
          accessToken: session.accessToken, merchantId, storeId,
          sku: request.sku, description: request.description, barcode: request.barcode,
        });
      if (!current() || scopeRef.current !== ticket) return;
      setSaved({scope: ticket, item});
      setNotice({scope: ticket,
        text: 'Ürün kimliği kaydedildi. Fiyat, stok, KDV ve satış yetkisi henüz yok.'});
    } catch (error) {
      if (!current() || scopeRef.current !== ticket) return;
      let message = 'Dahili ürün kaydı yapılamadı.';
      if (error instanceof PosApiFailure) {
        if (error.kind === 'UNAUTHORIZED') message = 'Oturum sona erdi; yeniden giriş gerekiyor.';
        else if (error.kind === 'FORBIDDEN') message = 'Yetkin yok veya dahili kayıt bu mağazada kapalı.';
        else if (error.kind === 'HTTP_ERROR' && error.status === 404) {
          message = 'Dahili ürün kayıt servisi bu sunucuda açık değil.';
        } else if (error.kind === 'HTTP_ERROR' && error.status === 409) {
          message = 'Bu işletmede SKU veya barkod zaten kayıtlı.';
        } else if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE') {
          // A timed-out admin write may have committed remotely.
          uncertain.current = true;
          message = 'Sunucu sonucu belirsiz. Kaydı kontrol etmeden yeniden gönderme.';
        } else if (error.kind === 'INVALID_RESPONSE') {
          uncertain.current = true;
          message = 'Sunucu yanıtı doğrulanamadı; kayıt oluşmuş olabilir. Yeniden gönderme.';
        }
      } else {
        uncertain.current = true;
        message = 'Sonuç belirsiz, kaydı kontrol etmeden tekrar gönderme.';
      }
      setNotice({scope: ticket, text: message});
    } finally {
      if (current() && scopeRef.current === ticket) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <View style={styles.card} testID="internal-product-admin">
      <Text style={styles.heading}>Dahili ürün kaydı</Text>
      <Text style={styles.hint}>
        Yalnızca yetkili yönetici için barkod ve ürün kimliği.
        Backend özelliği varsayılan olarak kapalıdır. Fiyat, stok ve ödeme eklenmez.
      </Text>
      <Text style={styles.fieldLabel}>Ürün kodu (SKU)</Text>
      <TextInput testID="internal-product-sku" accessibilityLabel="Ürün kodu SKU"
        autoCapitalize="none" autoCorrect={false} maxLength={64}
        value={visible.sku} onChangeText={value => edit('sku', value)} style={styles.input}/>
      <Text style={styles.fieldLabel}>Ürün adı</Text>
      <TextInput testID="internal-product-description" accessibilityLabel="Ürün adı"
        autoCapitalize="sentences" autoCorrect={false} maxLength={200}
        value={visible.description} onChangeText={value => edit('description', value)}
        style={styles.input}/>
      <Text style={styles.fieldLabel}>Barkod</Text>
      <TextInput testID="internal-product-barcode" accessibilityLabel="Ürün barkodu"
        autoCapitalize="none" autoCorrect={false} maxLength={64}
        keyboardType="default" value={visible.barcode}
        onChangeText={value => edit('barcode', value)} style={styles.input}/>
      <Pressable testID="internal-product-submit" accessibilityRole="button"
        accessibilityLabel="Dahili ürün kimliğini kaydet"
        accessibilityState={{disabled}} disabled={disabled}
        onPress={() => {void submit();}}
        style={[styles.button, disabled && styles.buttonDisabled]}>
        <Text style={styles.buttonText}>{busy ? 'Kaydediliyor…' : 'Ürün kimliğini kaydet'}</Text>
      </Pressable>
      {visibleSaved ? (
        <Text testID="internal-product-saved" style={styles.success}>
          Kaydedilen SKU: {visibleSaved.sku} · Barkod: {visibleSaved.barcode}
        </Text>
      ) : null}
      {visibleNotice ? (
        <Text testID="internal-product-notice" accessibilityLiveRegion="polite"
          style={styles.notice}>{visibleNotice}</Text>
      ) : null}
    </View>
  );
}
