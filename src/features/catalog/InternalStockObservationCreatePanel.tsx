import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalUnverifiedUnitProposal,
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
type Scoped<T> = Readonly<{scope: Scope; value: T}>;
type Units = Readonly<{
  scope: Scope; loaded: boolean; page: number; hasNext: boolean;
  items: readonly InternalUnverifiedUnitProposal[];
}>;
const empty = (scope: Scope): Units => ({
  scope, loaded: false, page: 0, hasNext: false, items: [],
});
const validQuantity = (text: string) =>
  /^(0|[1-9][0-9]{0,12})$/.test(text) &&
  Number.isSafeInteger(Number(text)) && Number(text) <= 1000000000000;

/**
 * Append-only UNVERIFIED count observation. Not a stock adjustment, balance,
 * reserve, scale calibration, approval or cashier-ready inventory.
 */
export default function InternalStockObservationCreatePanel({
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
  const [unitView, setUnitView] = useState<Units>(() => empty(bound));
  const [selected, setSelected] = useState<Scoped<string> | null>(null);
  const [quantity, setQuantity] = useState<Scoped<string> | null>(null);
  const [notice, setNotice] = useState<Scoped<string> | null>(null);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const inputEpoch = useRef(0);
  const pending = useRef(false);
  const uncertain = useRef(false);
  const submitted = useRef(false);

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
    inputEpoch.current++;
    pending.current = false;
    uncertain.current = false;
    submitted.current = false;
    setUnitView(empty(scopeRef.current));
    setSelected(null);
    setQuantity(null);
    setNotice(null);
    setBusy(false);
  }
  useEffect(() => {
    reset();
  }, [session, session.accessToken, session.accessTokenExpiresAt,
    session.context, session.user.id, merchantId, storeId, productId, baseUrl, role]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      scopeRef.current = {...scopeRef.current};
      reset();
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => () => {
    scopeRef.current = {...scopeRef.current};
    generation.current++;
    inputEpoch.current++;
  }, []);

  if (!allowed()) return null;
  const units = unitView.scope === bound ? unitView : empty(bound);
  const unitId = selected?.scope === bound ? selected.value : '';
  const atomsText = quantity?.scope === bound ? quantity.value : '';
  const message = notice?.scope === bound ? notice.value : '';
  const chosen = units.items.find(unit => unit.id === unitId &&
    unit.merchantId.toLowerCase() === merchantId.toLowerCase() &&
    unit.status === 'PROPOSED_UNVERIFIED');
  const hasNext = units.loaded && units.hasNext && units.page < 1000;
  const canFetch = !busy && !pending.current && !uncertain.current &&
    !submitted.current;
  const canSubmit = canFetch && units.loaded && !!chosen && validQuantity(atomsText);
  const capturedEpoch = inputEpoch.current;
  const styles = StyleSheet.create({
    panel: {backgroundColor: palette.surface, borderColor: palette.border,
      borderWidth: 1, borderRadius: 12, padding: space.md, marginTop: space.md},
    title: {fontSize: 16, fontWeight: '800', color: palette.ink},
    hint: {fontSize: 14, color: palette.muted, marginTop: space.sm, lineHeight: 20},
    item: {borderTopWidth: 1, borderTopColor: palette.border,
      marginTop: space.md, paddingVertical: space.sm},
    itemTitle: {fontSize: 15, fontWeight: '700', color: palette.ink},
    button: {backgroundColor: palette.surfaceAlt, borderColor: palette.border,
      borderWidth: 1, borderRadius: 10, minHeight: layoutTokens.minTouchTarget,
      alignItems: 'center', justifyContent: 'center',
      marginTop: space.md, paddingHorizontal: space.md},
    buttonText: {fontSize: 15, fontWeight: '800', color: palette.ink},
    input: {color: palette.ink, backgroundColor: palette.surfaceAlt,
      borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      minHeight: layoutTokens.minTouchTarget, fontSize: 16,
      marginTop: space.md, paddingHorizontal: space.md},
    disabled: {opacity: 0.45},
    notice: {color: palette.caution, marginTop: space.md, lineHeight: 20},
  });
  function feedback(error: unknown, writing: boolean): string {
    if (!(error instanceof PosApiFailure)) {
      return writing ? 'İşlem sonucu BELİRSİZ. Önce sunucudan kontrol et.'
        : 'Onaysız birim önerileri alınamadı.';
    }
    if (error.kind === 'UNAUTHORIZED') return 'Oturum geçersiz. Yeniden giriş yap.';
    if (error.kind === 'FORBIDDEN') return 'Bu mağazada sayım önerisi yetkin yok.';
    if (error.kind === 'HTTP_ERROR' && error.status === 404) {
      return 'Ürün, onaysız birim veya özellik bu sunucuda bulunamadı.';
    }
    if (error.kind === 'HTTP_ERROR' && error.status === 409) {
      return 'Kayıt çakıştı. Tekrar yazmadan önce sunucuyu kontrol et.';
    }
    if (writing) return 'İşlem sonucu BELİRSİZ veya reddedildi. Aynı sayımı tekrar gönderme.';
    if (error.kind === 'INVALID_RESPONSE') return 'Birim önerisi listesi doğrulanamadı.';
    return 'Bağlantı yok. Birim listesini manuel yenile.';
  }

  async function loadUnits(more: boolean) {
    if (!isCurrent() || !canFetch || pending.current || (more && !hasNext)) return;
    const page = more ? units.page + 1 : 0;
    const ticket = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    if (!more) {
      inputEpoch.current++;
      setUnitView(empty(bound));
      setSelected(null);
    }
    try {
      const result = await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .listInternalUnitProposals({
          accessToken: bound.bearer, merchantId, storeId, page, limit: 20,
        });
      if (ticket !== generation.current || !isCurrent()) return;
      const prev = more ? units.items : [];
      const ids = new Set(prev.map(x => x.id.toLowerCase()));
      const codes = new Set(prev.map(x => x.unitCode));
      for (const item of result.units) {
        if (item.status !== 'PROPOSED_UNVERIFIED' ||
            item.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
            ids.has(item.id.toLowerCase()) || codes.has(item.unitCode)) {
          throw new PosApiFailure('INVALID_RESPONSE');
        }
        ids.add(item.id.toLowerCase());
        codes.add(item.unitCode);
      }
      setUnitView({scope: bound, loaded: true, page, hasNext: result.hasNext,
        items: [...prev, ...result.units]});
    } catch (error) {
      if (ticket !== generation.current || !isCurrent()) return;
      inputEpoch.current++;
      setUnitView(empty(bound));
      setSelected(null);
      setNotice({scope: bound, value: feedback(error, false)});
    } finally {
      if (ticket === generation.current && isCurrent()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }
  function chooseUnit(unit: InternalUnverifiedUnitProposal) {
    if (!isCurrent() || pending.current || uncertain.current || submitted.current ||
        !units.items.some(x => x.id === unit.id && x.unitCode === unit.unitCode &&
          x.merchantId.toLowerCase() === merchantId.toLowerCase() &&
          x.status === 'PROPOSED_UNVERIFIED')) return;
    inputEpoch.current++;
    setSelected({scope: bound, value: unit.id});
    setNotice(null);
  }
  function editQuantity(value: string) {
    if (!isCurrent() || pending.current || uncertain.current || submitted.current) return;
    inputEpoch.current++;
    setQuantity({scope: bound, value});
    setNotice(null);
  }
  async function submit() {
    if (!isCurrent() || !canSubmit || pending.current ||
        uncertain.current || submitted.current ||
        capturedEpoch !== inputEpoch.current || !chosen) return;
    const atoms = Number(atomsText);
    if (!validQuantity(atomsText)) return;
    const ticket = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const result = await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .proposeInternalStockObservation({
          accessToken: bound.bearer, merchantId, storeId, productId,
          unitProposalId: chosen.id, quantityAtoms: atoms,
        });
      if (ticket !== generation.current || !isCurrent()) return;
      if (result.status !== 'PROPOSED_UNVERIFIED' ||
          result.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
          result.storeId.toLowerCase() !== storeId.toLowerCase() ||
          result.productId.toLowerCase() !== productId.toLowerCase() ||
          result.unitProposalId.toLowerCase() !== chosen.id.toLowerCase() ||
          result.quantityAtoms !== atoms) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      submitted.current = true;
      setNotice({scope: bound, value:
        'ONAYSIZ sayım gözlemi kaydedildi. BU STOK BAKİYESİ DEĞİLDİR.'});
    } catch (error) {
      if (ticket !== generation.current || !isCurrent()) return;
      // Append-only write may have succeeded despite missing HTTP response.
      uncertain.current = true;
      setNotice({scope: bound, value: feedback(error, true)});
    } finally {
      if (ticket === generation.current && isCurrent()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <View testID="internal-stock-create-panel" style={styles.panel}>
      <Text style={styles.title}>Ürün sayım gözlemi öner (ONAYSIZ)</Text>
      <Text style={styles.hint}>
        Bu ürün için geçmiş sayım gözlemi kaydet. Miktar atomu onaylı ölçü
        birimi veya satılabilir stok miktarı değildir. Tahsilata bağlanmaz.
      </Text>
      <Pressable testID="internal-stock-create-load-units"
        accessibilityRole="button" accessibilityLabel="Onaysız birim önerilerini getir"
        accessibilityState={{disabled: !canFetch}} disabled={!canFetch}
        style={[styles.button, !canFetch && styles.disabled]}
        onPress={() => {void loadUnits(false);}}>
        <Text style={styles.buttonText}>{busy ? 'Yükleniyor…' : 'Birim önerilerini getir'}</Text>
      </Pressable>
      {units.loaded && units.items.length === 0 ? (
        <Text testID="internal-stock-create-empty" style={styles.hint}>
          Bu işletmede onaysız birim önerisi yok.
        </Text>
      ) : null}
      {units.items.map(unit => (
        <View key={unit.id} style={styles.item}
          testID={'internal-stock-create-unit-' + unit.id}>
          <Text style={styles.itemTitle}>
            {unit.unitCode} · {unit.dimension} · ONAYSIZ
          </Text>
          <Text style={styles.hint}>
            Önerilen ondalık basamak: {String(unit.proposedFractionalDigits)}
          </Text>
          <Pressable testID={'internal-stock-create-select-' + unit.id}
            accessibilityRole="button"
            accessibilityLabel={unit.unitCode + ' onaysız birim önerisini seç'}
            accessibilityState={{selected: unitId === unit.id,
              disabled: !canFetch}} disabled={!canFetch}
            style={[styles.button, !canFetch && styles.disabled]}
            onPress={() => chooseUnit(unit)}>
            <Text style={styles.buttonText}>
              {unitId === unit.id ? 'Seçili onaysız birim' : 'Onaysız birimi seç'}
            </Text>
          </Pressable>
        </View>
      ))}
      {hasNext ? (
        <Pressable testID="internal-stock-create-more-units"
          accessibilityRole="button" accessibilityLabel="Daha fazla birim önerisi getir"
          accessibilityState={{disabled: !canFetch}} disabled={!canFetch}
          style={[styles.button, !canFetch && styles.disabled]}
          onPress={() => {void loadUnits(true);}}>
          <Text style={styles.buttonText}>Daha fazla birim önerisi</Text>
        </Pressable>
      ) : null}
      <Text style={styles.hint}>Gözlenen atom miktarı (tam sayı, 0–1000000000000)</Text>
      <TextInput testID="internal-stock-create-quantity"
        accessibilityLabel="Onaysız sayım gözlemi atom miktarı"
        style={styles.input} keyboardType="number-pad"
        value={atomsText} onChangeText={editQuantity} maxLength={13}
        editable={!busy && !uncertain.current && !submitted.current}
        placeholder="Örnek: 1500" placeholderTextColor={palette.muted}/>
      <Pressable testID="internal-stock-create-submit"
        accessibilityRole="button" accessibilityLabel="ONAYSIZ sayım gözlemi kaydet"
        accessibilityState={{disabled: !canSubmit}} disabled={!canSubmit}
        style={[styles.button, !canSubmit && styles.disabled]}
        onPress={() => {void submit();}}>
        <Text style={styles.buttonText}>
          {busy ? 'Gönderiliyor…' : 'ONAYSIZ sayım gözlemini kaydet'}
        </Text>
      </Pressable>
      {message ? (
        <Text testID="internal-stock-create-notice" accessibilityLiveRegion="polite"
          style={styles.notice}>{message}</Text>
      ) : null}
      <Pressable testID="internal-stock-create-close"
        accessibilityRole="button" accessibilityLabel="Sayım önerisini kapat"
        style={styles.button}
        onPress={() => {if (isCurrent() && !pending.current) onCancel();}}>
        <Text style={styles.buttonText}>Kapat</Text>
      </Pressable>
    </View>
  );
}
