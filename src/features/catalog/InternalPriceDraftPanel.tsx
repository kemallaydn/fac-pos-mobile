import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalPriceDraftView,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string; productId: string;
  onCancel?: () => void;
}>;
type Scope = Readonly<{
  bearer: string; expiresAt: string; userId: string;
  merchantId: string; storeId: string; productId: string;
  baseUrl: string; role: string;
  session: PosSessionSnapshot; context: PosSessionSnapshot['context'];
}>;
type Scoped<T> = Readonly<{scope: Scope; value: T}>;
type Discovery = 'unknown' | 'missing' | 'found';

const MAX_LONG = '9223372036854775807';
function amountIsValid(value: string): boolean {
  return /^[1-9][0-9]{0,18}$/.test(value) &&
    (value.length < MAX_LONG.length ||
      (value.length === MAX_LONG.length && value <= MAX_LONG));
}

/**
 * Administrative DRAFT only. It is intentionally not a current retail price,
 * price calculator, quote/stock authorization or a payment entrypoint.
 */
export default function InternalPriceDraftPanel({
  palette, baseUrl, session, merchantId, storeId, productId, onCancel,
}: Props) {
  const role = session.context.merchants.find(m => m.id === merchantId)?.role ?? 'UNKNOWN';
  const snapshot: Scope = {
    bearer: session.accessToken, expiresAt: session.accessTokenExpiresAt,
    userId: session.user.id, merchantId, storeId, productId, baseUrl, role,
    session, context: session.context,
  };
  const scopeRef = useRef<Scope>(snapshot);
  const old = scopeRef.current;
  if (old.bearer !== snapshot.bearer || old.expiresAt !== snapshot.expiresAt ||
      old.userId !== snapshot.userId || old.merchantId !== snapshot.merchantId ||
      old.storeId !== snapshot.storeId || old.productId !== snapshot.productId ||
      old.baseUrl !== snapshot.baseUrl || old.role !== snapshot.role ||
      old.session !== snapshot.session || old.context !== snapshot.context) {
    scopeRef.current = snapshot;
  }
  const bound = scopeRef.current;
  const [currency, setCurrency] = useState<Scoped<string> | null>(null);
  const [digits, setDigits] = useState<Scoped<string> | null>(null);
  const [amount, setAmount] = useState<Scoped<string> | null>(null);
  const [receipt, setReceipt] = useState<Scoped<InternalPriceDraftView> | null>(null);
  const [discovery, setDiscovery] = useState<Scoped<Discovery> | null>(null);
  const [notice, setNotice] = useState<Scoped<string> | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const uncertain = useRef(false);
  const generation = useRef(0);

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
    generation.current++;
    inFlight.current = false;
    uncertain.current = false;
    setCurrency(null);
    setDigits(null);
    setAmount(null);
    setReceipt(null);
    setDiscovery(null);
    setNotice(null);
    setBusy(false);
  };
  useEffect(() => {
    reset();
  }, [session, session.context, session.user.id, session.accessToken,
      session.accessTokenExpiresAt, baseUrl, merchantId, storeId, productId, role]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      scopeRef.current = {...scopeRef.current};
      reset();
    });
    return () => sub.remove();
  }, []);
  useEffect(() => () => {
    generation.current++;
    scopeRef.current = {...scopeRef.current};
  }, []);

  if (!allowed()) return null;
  const curr = currency?.scope === bound ? currency.value : '';
  const minor = digits?.scope === bound ? digits.value : '';
  const currentAmount = amount?.scope === bound ? amount.value : '';
  const value = receipt?.scope === bound ? receipt.value : null;
  const found = discovery?.scope === bound ? discovery.value : 'unknown';
  const message = notice?.scope === bound ? notice.value : '';
  const validCurrency = /^[A-Z]{3}$/.test(curr);
  const validDigits = /^[0-3]$/.test(minor);
  const validAmount = amountIsValid(currentAmount);
  const canLookup = !busy && !inFlight.current && validCurrency;
  const canCreate = !busy && !inFlight.current && !uncertain.current &&
    found === 'missing' && value === null &&
    validCurrency && validDigits && validAmount;
  const canRevise = !busy && !inFlight.current && !uncertain.current &&
    found === 'found' && value !== null && validAmount &&
    value.currencyCode === curr && value.minorDigits.toString() === minor &&
    value.unitPriceMinor !== currentAmount;

  const styles = StyleSheet.create({
    card: {backgroundColor: palette.surface, borderColor: palette.border,
      borderWidth: 1, borderRadius: 16, padding: space.lg, marginTop: space.md},
    title: {fontSize: 17, fontWeight: '800', color: palette.ink},
    warning: {fontSize: 14, fontWeight: '800', color: palette.caution,
      lineHeight: 21, marginTop: space.md},
    hint: {fontSize: 14, lineHeight: 20, color: palette.muted, marginTop: space.sm},
    label: {fontSize: 14, fontWeight: '700', color: palette.ink, marginTop: space.md},
    input: {minHeight: layoutTokens.minTouchTarget, marginTop: space.xs,
      borderWidth: 1, borderColor: palette.border, borderRadius: 10,
      paddingHorizontal: space.md, backgroundColor: palette.canvas,
      fontSize: 16, color: palette.ink},
    button: {minHeight: layoutTokens.minTouchTarget, marginTop: space.md,
      borderRadius: 10, borderWidth: 1, borderColor: palette.border,
      backgroundColor: palette.surfaceAlt, justifyContent: 'center',
      alignItems: 'center', paddingHorizontal: space.md},
    buttonText: {color: palette.ink, fontSize: 15, fontWeight: '800'},
    muted: {opacity: 0.45},
    message: {fontSize: 14, color: palette.caution, lineHeight: 20, marginTop: space.md},
  });
  function client() {
    return createPosApiClient({baseUrl:baseUrl.trim(), timeoutMs:8000});
  }
  function feedback(error: unknown): string {
    if (!(error instanceof PosApiFailure)) {
      return 'Taslak sonucu doğrulanamadı. Tekrar yazmadan önce sunucuyu kontrol et.';
    }
    if (error.kind === 'UNAUTHORIZED') return 'Oturum geçersiz. Yeniden giriş gerekiyor.';
    if (error.kind === 'FORBIDDEN') return 'Bu mağazanın taslak yönetimine yetkin yok.';
    if (error.kind === 'HTTP_ERROR' && error.status === 409) {
      return 'Taslak başka oturumda değişmiş veya zaten mevcut. Sunucudan tekrar getir.';
    }
    if (error.kind === 'HTTP_ERROR' && error.status === 404) {
      return 'Taslak/ürün bulunamadı ya da özellik kapalı. Sunucudan tekrar kontrol et.';
    }
    if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE' ||
        error.kind === 'INVALID_RESPONSE') {
      return 'İşlem sonucu BELİRSİZ. Tekrar kaydetmeden önce mevcut taslağı sunucudan kontrol et.';
    }
    return 'Taslak işlemi başarısız. Yeniden yazmadan önce sunucuyu kontrol et.';
  }

  function editCurrency(nextCurrency: string) {
    if (!current() || inFlight.current) return;
    generation.current++;
    setCurrency({scope:bound, value:nextCurrency});
    setDigits(null);
    setAmount(null);
    setReceipt(null);
    setDiscovery(null);
    setNotice(null);
    uncertain.current = false;
  }
  function editDigits(nextDigits: string) {
    if (!current() || inFlight.current || value !== null) return;
    setDigits({scope:bound, value:nextDigits});
    setNotice(null);
  }
  function editAmount(nextAmount: string) {
    if (!current() || inFlight.current || uncertain.current) return;
    setAmount({scope:bound, value:nextAmount});
    setNotice(null);
  }

  async function lookup() {
    if (!current() || !canLookup || inFlight.current) return;
    const scope = bound;
    const selectedCurrency = curr;
    const ticket = ++generation.current;
    inFlight.current = true;
    setBusy(true);
    setReceipt(null);
    setDiscovery(null);
    setNotice(null);
    try {
      const result = await client().findInternalPriceDraft({
        accessToken:scope.bearer, merchantId, storeId, productId,
        currencyCode:selectedCurrency,
      });
      if (ticket !== generation.current || !current() || scopeRef.current !== scope) return;
      uncertain.current = false;
      setReceipt({scope,value:result});
      setDiscovery({scope,value:'found'});
      setDigits({scope,value:String(result.minorDigits)});
      setAmount({scope,value:result.unitPriceMinor});
    } catch (error) {
      if (ticket !== generation.current || !current() || scopeRef.current !== scope) return;
      if (error instanceof PosApiFailure && error.kind === 'HTTP_ERROR' && error.status === 404) {
        // 404 may mean no draft OR feature OFF; never fabricate an existing price.
        uncertain.current = false;
        setDiscovery({scope,value:'missing'});
        setNotice({scope,value:'Bu ürün/para birimi için taslak görünmüyor veya özellik kapalı. Yeni kayıt ayrı bir yönetici onayı gerektirir.'});
      } else {
        setDiscovery({scope,value:'unknown'});
        setNotice({scope,value:feedback(error)});
      }
    } finally {
      if (ticket === generation.current && current() && scopeRef.current === scope) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  }

  async function write(mode: 'create' | 'revise') {
    if (!current() || inFlight.current || uncertain.current ||
        (mode === 'create' ? !canCreate : !canRevise)) return;
    const scope = bound;
    const atAmount = currentAmount;
    const atValue = value;
    const atCurrency = curr;
    const atDigits = minor;
    const ticket = ++generation.current;
    inFlight.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const api = client();
      const result = mode === 'create'
        ? await api.createInternalPriceDraft({
            accessToken:scope.bearer, merchantId, storeId, productId,
            currencyCode:atCurrency, minorDigits:Number(atDigits),
            unitPriceMinor:atAmount,
          })
        : await api.reviseInternalPriceDraft({
            accessToken:scope.bearer, merchantId, storeId, draftId:atValue!.id,
            expectedVersion:atValue!.version, unitPriceMinor:atAmount,
          });
      if (ticket !== generation.current || !current() || scopeRef.current !== scope) return;
      uncertain.current = false;
      setReceipt({scope,value:result});
      setDiscovery({scope,value:'found'});
      setDigits({scope,value:String(result.minorDigits)});
      setAmount({scope,value:result.unitPriceMinor});
      setNotice({scope,value:'Onaysız DRAFT kaydedildi. Satış, stok, vergi ve ödeme yetkisi verilmedi.'});
    } catch (error) {
      if (ticket !== generation.current || !current() || scopeRef.current !== scope) return;
      uncertain.current = true;
      setReceipt(null);
      setDiscovery({scope,value:'unknown'});
      setNotice({scope,value:feedback(error)});
    } finally {
      if (ticket === generation.current && current() && scopeRef.current === scope) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <View testID="internal-price-draft-panel" style={styles.card}>
      <Text style={styles.title}>Dahili fiyat taslağı</Text>
      <Text testID="internal-price-draft-warning" style={styles.warning}>
        ONAYSIZ TASLAK. SATIŞTA KULLANILMAZ.
      </Text>
      <Text style={styles.hint}>
        Para birimi ve küsurat ölçeğini yönetici açıkça belirtir.
        Vergi, stok, döviz dönüşümü veya fiyat yayınlama yoktur.
      </Text>
      <Text style={styles.label}>Para birimi kodu (ör. TRY)</Text>
      <TextInput testID="internal-price-draft-currency"
        accessibilityLabel="Taslak para birimi kodu"
        value={curr} onChangeText={editCurrency} autoCapitalize="characters"
        autoCorrect={false} maxLength={3}
        editable={!busy} style={styles.input}/>
      <Text style={styles.label}>Alt birim basamağı (0 ila 3)</Text>
      <TextInput testID="internal-price-draft-digits"
        accessibilityLabel="Taslak alt para birimi basamağı"
        value={minor} onChangeText={editDigits} keyboardType="number-pad"
        maxLength={1} editable={!busy && value === null}
        style={[styles.input,(busy || value !== null) && styles.muted]}/>
      <Pressable testID="internal-price-draft-lookup"
        accessibilityRole="button" accessibilityLabel="Ürünün taslak fiyat kaydını kontrol et"
        accessibilityState={{disabled:!canLookup}} disabled={!canLookup}
        onPress={()=>{void lookup();}}
        style={[styles.button,!canLookup && styles.muted]}>
        <Text style={styles.buttonText}>Mevcut taslağı sunucudan kontrol et</Text>
      </Pressable>
      {found === 'missing' || value !== null ? (
        <>
          {value !== null ? (
            <Text testID="internal-price-draft-version" style={styles.hint}>
              Kayıt: {value.currencyCode} · Sürüm: {value.version} · Durum: DRAFT
            </Text>
          ) : null}
          <Text style={styles.label}>Alt para birimi cinsinden tutar (tam sayı metin)</Text>
          <TextInput testID="internal-price-draft-amount"
            accessibilityLabel="Taslak tutarı alt para birimi olarak gir"
            value={currentAmount} onChangeText={editAmount}
            keyboardType="number-pad" maxLength={19}
            editable={!busy && !uncertain.current}
            style={[styles.input,busy && styles.muted]}/>
          {value === null ? (
            <Pressable testID="internal-price-draft-create"
              accessibilityRole="button"
              accessibilityLabel="Yeni onaysız fiyat taslağını kaydet"
              accessibilityState={{disabled:!canCreate}} disabled={!canCreate}
              onPress={()=>{void write('create');}}
              style={[styles.button,!canCreate && styles.muted]}>
              <Text style={styles.buttonText}>Yeni ONAYSIZ taslağı oluştur</Text>
            </Pressable>
          ) : (
            <Pressable testID="internal-price-draft-revise"
              accessibilityRole="button"
              accessibilityLabel="Fiyat taslağını aynı sürümle güncelle"
              accessibilityState={{disabled:!canRevise}} disabled={!canRevise}
              onPress={()=>{void write('revise');}}
              style={[styles.button,!canRevise && styles.muted]}>
              <Text style={styles.buttonText}>DRAFT tutarını sürüm kontrolüyle güncelle</Text>
            </Pressable>
          )}
        </>
      ) : null}
      {message ? (
        <Text testID="internal-price-draft-notice"
          accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>
      ) : null}
      <Pressable testID="internal-price-draft-close"
        accessibilityRole="button" accessibilityLabel="Taslak fiyat yönetimini kapat"
        style={styles.button}
        onPress={()=>{if(current() && !inFlight.current) onCancel?.();}}>
        <Text style={styles.buttonText}>Kapat</Text>
      </Pressable>
    </View>
  );
}
