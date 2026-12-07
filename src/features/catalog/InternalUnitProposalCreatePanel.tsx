import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {createPosApiClient, PosApiFailure} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string;
}>;
type Scope = Readonly<{
  bearer: string; expiresAt: string; userId: string;
  merchantId: string; storeId: string; role: string; baseUrl: string;
  context: PosSessionSnapshot['context']; session: PosSessionSnapshot;
}>;
type Dimension = 'COUNT' | 'MASS' | 'VOLUME';
type Scoped<T> = Readonly<{scope: Scope; value: T}>;
const dimensions: readonly Dimension[] = ['COUNT', 'MASS', 'VOLUME'];
const digits: readonly number[] = [0, 1, 2, 3, 4, 5, 6];

/** Human-submitted UNVERIFIED unit proposal, not certified conversion/scale. */
export default function InternalUnitProposalCreatePanel({
  palette, baseUrl, session, merchantId, storeId,
}: Props) {
  const role = session.context.merchants.find(m => m.id === merchantId)?.role ?? 'UNKNOWN';
  const next: Scope = {
    bearer: session.accessToken, expiresAt: session.accessTokenExpiresAt,
    userId: session.user.id, merchantId, storeId, role, baseUrl,
    context: session.context, session,
  };
  const scopeRef = useRef<Scope>(next);
  const old = scopeRef.current;
  if (old.bearer !== next.bearer || old.expiresAt !== next.expiresAt ||
      old.userId !== next.userId || old.merchantId !== next.merchantId ||
      old.storeId !== next.storeId || old.role !== next.role ||
      old.baseUrl !== next.baseUrl || old.context !== next.context ||
      old.session !== next.session) {
    scopeRef.current = next;
  }
  const bound = scopeRef.current;
  const [codeState, setCodeState] = useState<Scoped<string> | null>(null);
  const [dimensionState, setDimensionState] = useState<Scoped<Dimension> | null>(null);
  const [digitsState, setDigitsState] = useState<Scoped<number> | null>(null);
  const [notice, setNotice] = useState<Scoped<string> | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const uncertain = useRef(false);
  const submitted = useRef(false);
  const generation = useRef(0);
  const inputEpoch = useRef(0);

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
    setCodeState(null);
    setDimensionState(null);
    setDigitsState(null);
    setNotice(null);
    setBusy(false);
  }
  useEffect(() => {
    reset();
  }, [session, session.accessToken, session.accessTokenExpiresAt, session.context,
    session.user.id, merchantId, storeId, baseUrl, role]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      scopeRef.current = {...scopeRef.current};
      reset();
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => () => {
    generation.current++;
    inputEpoch.current++;
    scopeRef.current = {...scopeRef.current};
  }, []);

  if (!allowed()) return null;
  const code = codeState?.scope === bound ? codeState.value : '';
  const dimension = dimensionState?.scope === bound ? dimensionState.value : null;
  const proposedFractionalDigits =
    digitsState?.scope === bound ? digitsState.value : null;
  const message = notice?.scope === bound ? notice.value : '';
  const codeValid = /^[A-Z][A-Z0-9_-]{0,15}$/.test(code);
  const canSubmit = codeValid && dimension !== null &&
    proposedFractionalDigits !== null && !busy && !pending.current &&
    !uncertain.current && !submitted.current;
  const capturedEpoch = inputEpoch.current;
  const styles = StyleSheet.create({
    title: {fontSize: 16, fontWeight: '800', color: palette.ink, marginTop: space.md},
    hint: {fontSize: 14, color: palette.muted, marginTop: space.sm, lineHeight: 20},
    input: {color: palette.ink, backgroundColor: palette.surfaceAlt,
      borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      minHeight: layoutTokens.minTouchTarget, paddingHorizontal: space.md,
      fontSize: 16, marginTop: space.md},
    options: {flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm},
    button: {backgroundColor: palette.surfaceAlt, borderWidth: 1,
      borderColor: palette.border, borderRadius: 10,
      minHeight: layoutTokens.minTouchTarget,
      justifyContent: 'center', alignItems: 'center',
      paddingHorizontal: space.md, marginTop: space.sm},
    buttonText: {fontSize: 15, fontWeight: '700', color: palette.ink},
    disabled: {opacity: 0.45},
    notice: {color: palette.caution, marginTop: space.md, lineHeight: 20},
  });
  function changeCode(value: string) {
    if (!isCurrent() || pending.current || uncertain.current) return;
    inputEpoch.current++;
    submitted.current = false;
    setCodeState({scope: bound, value});
    setNotice(null);
  }
  function selectDimension(value: Dimension) {
    if (!isCurrent() || pending.current || uncertain.current) return;
    inputEpoch.current++;
    submitted.current = false;
    setDimensionState({scope: bound, value});
    setNotice(null);
  }
  function selectDigits(value: number) {
    if (!isCurrent() || pending.current || uncertain.current) return;
    inputEpoch.current++;
    submitted.current = false;
    setDigitsState({scope: bound, value});
    setNotice(null);
  }

  async function submit() {
    if (!isCurrent() || !canSubmit || pending.current || uncertain.current ||
        submitted.current || capturedEpoch !== inputEpoch.current ||
        dimension === null || proposedFractionalDigits === null) return;
    const ticket = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const receipt = await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .proposeInternalUnit({
          accessToken: bound.bearer, merchantId, storeId,
          unitCode: code, dimension, proposedFractionalDigits,
        });
      if (ticket !== generation.current || !isCurrent()) return;
      if (receipt.status !== 'PROPOSED_UNVERIFIED' ||
          receipt.unitCode !== code || receipt.dimension !== dimension ||
          receipt.proposedFractionalDigits !== proposedFractionalDigits ||
          receipt.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
          receipt.originStoreId.toLowerCase() !== storeId.toLowerCase()) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      submitted.current = true;
      inputEpoch.current++;
      setCodeState(null);
      setDimensionState(null);
      setDigitsState(null);
      setNotice({scope: bound, value:
        'ONAYSIZ birim önerisi kaydedildi. Sunucudaki listeyi manuel yenile.'});
    } catch (error) {
      if (ticket !== generation.current || !isCurrent()) return;
      // Write may have committed even if HTTP confirmation was lost.
      uncertain.current = true;
      const denied = error instanceof PosApiFailure &&
        (error.kind === 'UNAUTHORIZED' || error.kind === 'FORBIDDEN');
      setNotice({scope: bound, value: denied
        ? 'Birim önerisi reddedildi. Oturum veya mağaza yetkisini kontrol et.'
        : 'İşlem sonucu BELİRSİZ veya reddedildi. Tekrar göndermeden önce sunucudaki önerileri kontrol et.'});
    } finally {
      if (ticket === generation.current && isCurrent()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <View testID="internal-unit-create-panel">
      <Text style={styles.title}>Yeni ölçü birimi öner (ONAYSIZ)</Text>
      <Text style={styles.hint}>
        Kod, boyut ve hassasiyet önerisi yap. Bunlar tartı kalibrasyonu,
        onaylı dönüşüm veya satılabilir stok bilgisi değildir.
      </Text>
      <TextInput testID="internal-unit-create-code"
        accessibilityLabel="Onaysız birim öneri kodu" style={styles.input}
        value={code} onChangeText={changeCode}
        maxLength={16} autoCapitalize="characters" autoCorrect={false}
        editable={!busy && !uncertain.current}
        placeholder="Birim kodu, örnek: KG" placeholderTextColor={palette.muted}/>
      <Text style={styles.hint}>Önerilen birim boyutu</Text>
      <View style={styles.options}>
        {dimensions.map(value => (
          <Pressable key={value} testID={'internal-unit-create-dimension-' + value}
            accessibilityRole="button"
            accessibilityLabel={value + ' boyutunu öner'}
            accessibilityState={{selected: dimension === value,
              disabled: busy || uncertain.current}}
            disabled={busy || uncertain.current}
            style={[styles.button, (busy || uncertain.current) && styles.disabled]}
            onPress={() => selectDimension(value)}>
            <Text style={styles.buttonText}>
              {dimension === value ? '✓ ' : ''}{value}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.hint}>Önerilen ondalık hassasiyet (0–6)</Text>
      <View style={styles.options}>
        {digits.map(value => (
          <Pressable key={value} testID={'internal-unit-create-digits-' + value}
            accessibilityRole="button"
            accessibilityLabel={String(value) + ' ondalık basamak öner'}
            accessibilityState={{selected: proposedFractionalDigits === value,
              disabled: busy || uncertain.current}}
            disabled={busy || uncertain.current}
            style={[styles.button, (busy || uncertain.current) && styles.disabled]}
            onPress={() => selectDigits(value)}>
            <Text style={styles.buttonText}>
              {proposedFractionalDigits === value ? '✓ ' : ''}{String(value)}
            </Text>
          </Pressable>
        ))}
      </View>
      <Pressable testID="internal-unit-create-submit"
        accessibilityRole="button"
        accessibilityLabel="ONAYSIZ birim önerisini kaydet"
        accessibilityState={{disabled: !canSubmit}} disabled={!canSubmit}
        style={[styles.button, !canSubmit && styles.disabled]}
        onPress={() => {void submit();}}>
        <Text style={styles.buttonText}>
          {busy ? 'Gönderiliyor…' : 'ONAYSIZ birim önerisini kaydet'}
        </Text>
      </Pressable>
      {message ? (
        <Text testID="internal-unit-create-notice"
          accessibilityLiveRegion="polite" style={styles.notice}>{message}</Text>
      ) : null}
    </View>
  );
}
