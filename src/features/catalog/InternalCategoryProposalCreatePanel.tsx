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
type Scoped<T> = Readonly<{scope: Scope; value: T}>;

/** One explicit proposal write; never approved taxonomy or a cashier operation. */
export default function InternalCategoryProposalCreatePanel({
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
  const [codeInput, setCodeInput] = useState<Scoped<string> | null>(null);
  const [nameInput, setNameInput] = useState<Scoped<string> | null>(null);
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
  const current = () => scopeRef.current === bound && allowed() &&
    session.accessToken === bound.bearer &&
    session.accessTokenExpiresAt === bound.expiresAt &&
    session.user.id === bound.userId &&
    session.context.merchants.find(m => m.id === merchantId)?.role === bound.role;
  const reset = () => {
    generation.current++;
    inputEpoch.current++;
    pending.current = false;
    uncertain.current = false;
    submitted.current = false;
    setCodeInput(null);
    setNameInput(null);
    setNotice(null);
    setBusy(false);
  };
  useEffect(() => {
    reset();
  }, [session, session.accessToken, session.accessTokenExpiresAt,
    session.context, session.user.id, baseUrl, merchantId, storeId, role]);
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
    inputEpoch.current++;
    scopeRef.current = {...scopeRef.current};
  }, []);

  if (!allowed()) return null;
  const code = codeInput?.scope === bound ? codeInput.value : '';
  const displayName = nameInput?.scope === bound ? nameInput.value : '';
  const message = notice?.scope === bound ? notice.value : '';
  const codeValid = /^[A-Z][A-Z0-9_-]{0,31}$/.test(code);
  const nameValid = !!displayName.trim() && displayName.length <= 120 &&
    displayName === displayName.trim() &&
    !/[\u0000-\u001f\u007f]/.test(displayName);
  const canSubmit = codeValid && nameValid && !busy && !pending.current &&
    !uncertain.current && !submitted.current;
  const capturedInputEpoch = inputEpoch.current;

  const styles = StyleSheet.create({
    title: {color: palette.ink, fontSize: 16, fontWeight: '800', marginTop: space.md},
    hint: {color: palette.muted, fontSize: 14, marginTop: space.sm, lineHeight: 20},
    input: {color: palette.ink, backgroundColor: palette.surfaceAlt,
      borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      minHeight: layoutTokens.minTouchTarget, paddingHorizontal: space.md,
      fontSize: 16, marginTop: space.md},
    button: {backgroundColor: palette.surfaceAlt, borderWidth: 1,
      borderColor: palette.border, borderRadius: 10,
      minHeight: layoutTokens.minTouchTarget,
      alignItems: 'center', justifyContent: 'center',
      marginTop: space.md, paddingHorizontal: space.md},
    buttonText: {color: palette.ink, fontSize: 15, fontWeight: '800'},
    disabled: {opacity: 0.45},
    notice: {color: palette.caution, marginTop: space.md, lineHeight: 20},
  });
  function editCode(value: string) {
    if (!current() || pending.current || uncertain.current) return;
    inputEpoch.current++;
    submitted.current = false;
    setCodeInput({scope: bound, value});
    setNotice(null);
  }
  function editName(value: string) {
    if (!current() || pending.current || uncertain.current) return;
    inputEpoch.current++;
    submitted.current = false;
    setNameInput({scope: bound, value});
    setNotice(null);
  }

  async function submit() {
    if (!current() || !canSubmit || pending.current ||
        uncertain.current || submitted.current ||
        capturedInputEpoch !== inputEpoch.current) return;
    const ticket = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const receipt = await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .proposeInternalCategory({
          accessToken: session.accessToken, merchantId, storeId,
          code, displayName,
        });
      if (ticket !== generation.current || !current()) return;
      if (receipt.status !== 'PROPOSED_UNVERIFIED' ||
          receipt.code !== code || receipt.displayName !== displayName ||
          receipt.merchantId.toLowerCase() !== merchantId.toLowerCase() ||
          receipt.originStoreId.toLowerCase() !== storeId.toLowerCase()) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      submitted.current = true;
      inputEpoch.current++;
      setCodeInput(null);
      setNameInput(null);
      setNotice({scope: bound, value:
        'ONAYSIZ kategori önerisi kaydedildi. Listede görmek için manuel yenile.'});
    } catch (error) {
      if (ticket !== generation.current || !current()) return;
      // The write might have succeeded if its HTTP response was lost.
      // Never automatically retry or enable a second submit on ambiguity.
      uncertain.current = true;
      const knownDenied = error instanceof PosApiFailure &&
        (error.kind === 'UNAUTHORIZED' || error.kind === 'FORBIDDEN');
      const messageText = knownDenied
        ? 'Kategori önerisi gönderilemedi: oturum veya yetki reddedildi.'
        : 'Öneri sonucu BELİRSİZ veya reddedildi. Yeniden göndermeden önce sunucudaki listeyi kontrol et.';
      setNotice({scope: bound, value: messageText});
    } finally {
      if (ticket === generation.current && current()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <View testID="internal-category-create-panel">
      <Text style={styles.title}>Yeni kategori öner (ONAYSIZ)</Text>
      <Text style={styles.hint}>
        Kodu ve adını yönetici olarak öner. Kaydedilse bile satış kategorisi
        olarak onaylanmaz. Belirsiz sonucu tekrar gönderme.
      </Text>
      <TextInput testID="internal-category-create-code"
        accessibilityLabel="Kategori öneri kodu" style={styles.input}
        value={code} onChangeText={editCode}
        maxLength={32} autoCapitalize="characters" autoCorrect={false}
        editable={!busy && !uncertain.current}
        placeholder="Kod, örnek: FOOD" placeholderTextColor={palette.muted}/>
      <TextInput testID="internal-category-create-name"
        accessibilityLabel="Kategori öneri adı" style={styles.input}
        value={displayName} onChangeText={editName}
        maxLength={120} autoCapitalize="sentences"
        editable={!busy && !uncertain.current}
        placeholder="Kategori adı" placeholderTextColor={palette.muted}/>
      <Pressable testID="internal-category-create-submit"
        accessibilityRole="button"
        accessibilityLabel="ONAYSIZ kategori önerisini kaydet"
        accessibilityState={{disabled: !canSubmit}} disabled={!canSubmit}
        style={[styles.button, !canSubmit && styles.disabled]}
        onPress={() => {void submit();}}>
        <Text style={styles.buttonText}>{busy ? 'Gönderiliyor…' : 'ONAYSIZ öneriyi kaydet'}</Text>
      </Pressable>
      {message ? (
        <Text testID="internal-category-create-notice"
          accessibilityLiveRegion="polite" style={styles.notice}>{message}</Text>
      ) : null}
    </View>
  );
}
