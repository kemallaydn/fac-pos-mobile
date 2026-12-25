import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {describeSignInFailure} from './describeSignInFailure';
import {
  createPosApiClient,
  PosApiFailure,
  type CurrentPosContext,
  type PosPasswordSession,
} from '../../infrastructure/http/PosApiClient';
import {
  selectAuthorizedStore,
  sessionHasValidScope,
  type PosSessionSnapshot,
  type PosStoreSelection,
} from './posSessionModel';

type LoginScope = Readonly<{baseUrl: string; session: PosSessionSnapshot | null}>;
type LogoutRequest = Readonly<{
  session: PosSessionSnapshot;
  baseUrl: string;
  merchantId: string | null;
  storeId: string | null;
  originScope: LoginScope;
  originEpoch: number;
  loginAttemptVersion: number;
}>;

/** A destructive store choice belongs to one verified session and origin. */
type StoreSwitchIntent = Readonly<{
  session: PosSessionSnapshot;
  originMerchantId: string | null;
  originStoreId: string | null;
  merchantId: string;
  storeId: string;
}>;

type Props = Readonly<{
  palette: PosPalette;
  baseUrl: string;
  session: PosSessionSnapshot | null;
  selectedStore: PosStoreSelection | null;
  /** Unpriced, volatile barcode identity lines only; NOT financial activity proof. */
  hasUnpricedBasket?: boolean;
  onAuthenticated(session: PosSessionSnapshot): void;
  onLocalLogout(): void;
  onSelect(store: PosStoreSelection): void;
}>;

function stylesFor(p: PosPalette) {
  return StyleSheet.create({
    card: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: p.border,
      backgroundColor: p.surface,
      padding: space.lg,
      marginTop: space.lg,
    },
    title: {fontSize: 18, fontWeight: '800', color: p.ink},
    detail: {color: p.muted, marginTop: space.sm, fontSize: 14, lineHeight: 21},
    label: {fontWeight: '700', color: p.ink, marginTop: space.lg, marginBottom: space.sm},
    input: {
      minHeight: layoutTokens.minTouchTarget,
      paddingHorizontal: space.md,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: p.border,
      backgroundColor: p.canvas,
      color: p.ink,
      fontSize: 16,
    },
    button: {
      minHeight: layoutTokens.minTouchTarget,
      borderRadius: 10,
      backgroundColor: p.accent,
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: space.lg,
      paddingHorizontal: space.md,
    },
    disabled: {opacity: 0.45},
    buttonText: {color: p.canvas, fontSize: 16, fontWeight: '800'},
    mutedButton: {backgroundColor: p.surfaceAlt, borderWidth: 1, borderColor: p.border},
    mutedButtonText: {color: p.ink},
    item: {
      borderRadius: 12,
      borderWidth: 1,
      borderColor: p.border,
      minHeight: layoutTokens.minTouchTarget,
      paddingHorizontal: space.lg,
      paddingVertical: space.md,
      justifyContent: 'center',
      marginTop: space.md,
    },
    selected: {backgroundColor: p.accentSoft, borderColor: p.accent},
    merchantName: {color: p.muted, fontSize: 12, fontWeight: '700'},
    storeName: {color: p.ink, fontWeight: '700', fontSize: 16},
    feedback: {marginTop: space.md, color: p.caution, lineHeight: 21},
    highlighted: {color: p.accent, fontWeight: '700', marginTop: space.md},
    logoutWarning: {borderWidth: 1, borderColor: p.caution, borderRadius: 12,
      backgroundColor: p.cautionSoft, padding: space.lg, marginTop: space.lg},
    warningTitle: {color: p.caution, fontWeight: '800', fontSize: 16},
    warningText: {color: p.ink, fontSize: 14, lineHeight: 22, marginTop: space.sm},
  });
}


/**
 * No AsyncStorage, Redux persistence, token logging, password caching or
 * automatic retries. Store choices are read-only data, NOT terminal admission.
 */
export default function PosSessionPanel({
  palette, baseUrl, session, selectedStore, hasUnpricedBasket = false,
  onAuthenticated, onLocalLogout, onSelect,
}: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [confirmLogout, setConfirmLogout] = useState(false);
  // Each warning is single-use, even if a new warning shows the same basket.
  const [logoutIntent, setLogoutIntent] = useState<{session: PosSessionSnapshot} | null>(null);
  const logoutIntentRef = useRef<{session: PosSessionSnapshot} | null>(null);
  const [pendingStoreSwitch, setPendingStoreSwitch] = useState<StoreSwitchIntent | null>(null);
  // Consume the intent synchronously so duplicate press events do nothing.
  const pendingStoreSwitchRef = useRef<StoreSwitchIntent | null>(null);
  // A native store radio from an empty basket must not bypass the current
  // nonempty basket confirmation, even across A → B → A scope changes.
  const storeChoiceRef = useRef({session, baseUrl, hasUnpricedBasket,
    bearer: session?.accessToken, actorId: session?.user.id, expiresAt: session?.accessTokenExpiresAt,
    merchantId: selectedStore?.merchantId ?? null, storeId: selectedStore?.storeId ?? null});
  const previousStoreChoice = storeChoiceRef.current;
  if (previousStoreChoice.session !== session || previousStoreChoice.baseUrl !== baseUrl ||
      previousStoreChoice.hasUnpricedBasket !== hasUnpricedBasket ||
      previousStoreChoice.bearer !== session?.accessToken ||
      previousStoreChoice.actorId !== session?.user.id ||
      previousStoreChoice.expiresAt !== session?.accessTokenExpiresAt ||
      previousStoreChoice.merchantId !== (selectedStore?.merchantId ?? null) ||
      previousStoreChoice.storeId !== (selectedStore?.storeId ?? null)) {
    storeChoiceRef.current = {session, baseUrl, hasUnpricedBasket,
      bearer: session?.accessToken, actorId: session?.user.id, expiresAt: session?.accessTokenExpiresAt,
      merchantId: selectedStore?.merchantId ?? null, storeId: selectedStore?.storeId ?? null};
  }
  const storeChoiceScope = storeChoiceRef.current;
  const isOperatorActionCurrent = () => mounted.current &&
    storeChoiceRef.current === storeChoiceScope &&
    storeChoiceScope.bearer === session?.accessToken &&
    storeChoiceScope.actorId === session?.user.id &&
    storeChoiceScope.expiresAt === session?.accessTokenExpiresAt;
  const signingOut = useRef(false);
  const logoutRequestRef = useRef<LogoutRequest | null>(null);
  // This also changes while the session prop stays null and a new login starts.
  const loginAttemptVersion = useRef(0);
  // A delayed native press from a previous render cannot sign out a newer
  // session (or an unchanged session after its authorized store changed).
  const currentLogoutScope = useRef({
    session, baseUrl,
    merchantId: selectedStore?.merchantId ?? null,
    storeId: selectedStore?.storeId ?? null,
  });
  currentLogoutScope.current = {
    session, baseUrl,
    merchantId: selectedStore?.merchantId ?? null,
    storeId: selectedStore?.storeId ?? null,
  };
  const generation = useRef(0);
  // Source-of-truth for a login intent, even when the URL goes A -> B -> A.
  const loginScopeRef = useRef<LoginScope>({baseUrl, session});
  const loginScopeEpoch = useRef(0);
  if (loginScopeRef.current.baseUrl !== baseUrl ||
      loginScopeRef.current.session !== session) {
    loginScopeRef.current = {baseUrl, session};
    loginScopeEpoch.current += 1;
    // Local logout already removed the old token. Do not let its pending
    // server revoke prevent a replacement session from signing out.
    if (logoutRequestRef.current) signingOut.current = false;
  }
  const loginScope = loginScopeRef.current;
  // A password from origin A must never be reused after A -> B -> A,
  // even in the render before a scope-change effect clears the field.
  const passwordScopeRef = useRef<LoginScope | null>(null);
  // Retained native submit closures must never reuse previously typed secrets.
  // Input handlers also update this synchronously before React re-renders.
  const loginLifecycleEpoch = useRef(0);
  const [renderedLoginLifecycleEpoch, setRenderedLoginLifecycleEpoch] = useState(0);
  const latestCredentials = useRef({email, password});
  latestCredentials.current = {email, password};
  const mounted = useRef(true);
  // State updates need not be synchronous. This ref prevents double-submit
  // before React renders the disabled button.
  const inFlight = useRef(false);
  const s = stylesFor(palette);
  const valid = sessionHasValidScope(session);
  const canSignIn = !busy && AppState.currentState === 'active' && loginScope.session === null &&
    passwordScopeRef.current === loginScope &&
    !!baseUrl.trim() && !!email.trim() && !!password;

  useEffect(() => {
    // A new origin or session cancels the old login immediately. Keep the
    // local-first remote-logout warning while a logout is still pending.
    generation.current += 1;
    inFlight.current = false;
    setBusy(false);
    passwordScopeRef.current = null;
    if (!signingOut.current) {
      latestCredentials.current = {...latestCredentials.current, password: ''};
      setPassword('');
      setNotice('');
    }
  }, [loginScope]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      generation.current += 1;
      inFlight.current = false;
      logoutIntentRef.current = null;
      logoutRequestRef.current = null;
      signingOut.current = false;
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' || loginScopeRef.current.session !== null || signingOut.current) return;
      setRenderedLoginLifecycleEpoch(++loginLifecycleEpoch.current);
      // Do not preserve an anonymous login intent while the app is suspended.
      // Existing late-response handling revokes any issued JWT at its origin.
      generation.current += 1;
      inFlight.current = false;
      passwordScopeRef.current = null;
      latestCredentials.current = {...latestCredentials.current, password: ''};
      setPassword('');
      setBusy(false);
      setNotice('');
    });
    return () => subscription.remove();
  }, []);

  // A stale confirmation never survives a changed session or an emptied
  // local identity basket. This does not intercept forced session expiry.
  useEffect(() => {
    logoutIntentRef.current = null;
    setLogoutIntent(null);
    setConfirmLogout(false);
  }, [session, hasUnpricedBasket, selectedStore?.merchantId, selectedStore?.storeId]);

  // Invalidate destructive confirmation on a real session/store or basket change.
  // Harmless reallocation of the same selectedStore IDs does not revoke it.
  useEffect(() => {
    pendingStoreSwitchRef.current = null;
    setPendingStoreSwitch(null);
  }, [session, selectedStore?.merchantId, selectedStore?.storeId, hasUnpricedBasket]);

  function selectStoreSafely(merchantId: string, storeId: string) {
    if (!isOperatorActionCurrent() || !session || signingOut.current || !sessionHasValidScope(session)) return;
    const choice = selectAuthorizedStore(session.context, merchantId, storeId);
    if (!choice) return;
    if (selectedStore?.merchantId === choice.merchantId &&
        selectedStore?.storeId === choice.storeId) {
      // A checked radio item is not a request to discard an unpriced basket.
      pendingStoreSwitchRef.current = null;
      setPendingStoreSwitch(null);
      return;
    }
    if (!hasUnpricedBasket) {
      pendingStoreSwitchRef.current = null;
      setPendingStoreSwitch(null);
      onSelect(choice);
      return;
    }
    const intent: StoreSwitchIntent = {
      session,
      originMerchantId: selectedStore?.merchantId ?? null,
      originStoreId: selectedStore?.storeId ?? null,
      merchantId: choice.merchantId,
      storeId: choice.storeId,
    };
    pendingStoreSwitchRef.current = intent;
    setPendingStoreSwitch(intent);
  }

  function cancelStoreSwitch(expectedIntent: StoreSwitchIntent) {
    // An old native press must not dismiss a newer store choice.
    if (pendingStoreSwitchRef.current !== expectedIntent) return;
    pendingStoreSwitchRef.current = null;
    setPendingStoreSwitch(null);
  }

  function confirmStoreSwitch(expectedIntent: StoreSwitchIntent) {
    // Bind destructive confirmation to the exact rendered request, not the
    // most recent ref value (which may point to another store).
    if (!isOperatorActionCurrent() || pendingStoreSwitchRef.current !== expectedIntent) return;
    const intent = expectedIntent;
    pendingStoreSwitchRef.current = null;
    setPendingStoreSwitch(null);
    if (!intent || !session || intent.session !== session ||
        !hasUnpricedBasket || !sessionHasValidScope(session) ||
        intent.originMerchantId !== (selectedStore?.merchantId ?? null) ||
        intent.originStoreId !== (selectedStore?.storeId ?? null)) return;
    // Never use a pending local label/ID as independent proof of authority.
    const authorized = selectAuthorizedStore(
      session.context, intent.merchantId, intent.storeId);
    if (!authorized || (
      authorized.merchantId === selectedStore?.merchantId &&
      authorized.storeId === selectedStore?.storeId)) return;
    onSelect(authorized);
  }

  // Never display caller-supplied labels as an authenticated store name.
  const verifiedSelectedStore = selectedStore && session && sessionHasValidScope(session)
    ? selectAuthorizedStore(
      session.context, selectedStore.merchantId, selectedStore.storeId)
    : null;
  const validPendingSwitch = pendingStoreSwitch &&
    pendingStoreSwitchRef.current === pendingStoreSwitch &&
    hasUnpricedBasket && !!session && sessionHasValidScope(session) &&
    pendingStoreSwitch.session === session &&
    pendingStoreSwitch.originMerchantId === (selectedStore?.merchantId ?? null) &&
    pendingStoreSwitch.originStoreId === (selectedStore?.storeId ?? null)
      ? selectAuthorizedStore(
        session.context, pendingStoreSwitch.merchantId, pendingStoreSwitch.storeId)
      : null;

  function changeEmail(value: string) {
    if (!mounted.current || AppState.currentState !== 'active' ||
        renderedLoginLifecycleEpoch !== loginLifecycleEpoch.current ||
        loginScopeRef.current !== loginScope ||
        loginScope.session !== null || inFlight.current) return;
    // Revoke retained submit handlers in the *same native event batch*,
    // not only when React eventually re-renders the changed field.
    latestCredentials.current = {...latestCredentials.current, email: value};
    setEmail(value);
  }

  function changePassword(value: string) {
    if (!mounted.current || AppState.currentState !== 'active' ||
        renderedLoginLifecycleEpoch !== loginLifecycleEpoch.current ||
        loginScopeRef.current !== loginScope ||
        loginScope.session !== null || inFlight.current) return;
    passwordScopeRef.current = loginScope;
    latestCredentials.current = {...latestCredentials.current, password: value};
    setPassword(value);
  }

  async function signIn() {
    if (!mounted.current || AppState.currentState !== 'active' ||
        renderedLoginLifecycleEpoch !== loginLifecycleEpoch.current ||
        loginScopeRef.current !== loginScope ||
        loginScope.session !== null || inFlight.current ||
        passwordScopeRef.current !== loginScope ||
        !baseUrl.trim() || !email.trim() || !password ||
        latestCredentials.current.email !== email ||
        latestCredentials.current.password !== password) return;
    loginAttemptVersion.current += 1;
    inFlight.current = true;
    const request = ++generation.current;
    const isCurrent = () => mounted.current && AppState.currentState === 'active' &&
      loginScopeRef.current === loginScope &&
      loginScope.session === null && request === generation.current;
    const enteredPassword = password;
    // Retire the consumed plaintext before scheduling the React update.
    passwordScopeRef.current = null;
    latestCredentials.current = {...latestCredentials.current, password: ''};
    setPassword('');
    setBusy(true);
    setNotice('');
    let received: PosPasswordSession | undefined;
    let api: ReturnType<typeof createPosApiClient> | undefined;
    try {
      api = createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000});
      received = await api.passwordLogin(email.trim(), enteredPassword);
      if (!isCurrent()) {
        // Never query an old origin's context or admit its issued JWT.
        // Only its original API client may attempt best-effort revocation.
        void api.logout(received.accessToken).catch(() => undefined);
        return;
      }
      // Even a valid JWT does not assign an arbitrary tenant. Validate the
      // exact current user's scoped context before showing store choices.
      const context: CurrentPosContext = await api.context(received.accessToken);
      if (!isCurrent()) {
        void api.logout(received.accessToken).catch(() => undefined);
        return;
      }
      if (context.userId.toLowerCase() !== received.user.id.toLowerCase()) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      const accepted: PosSessionSnapshot = {
        accessToken: received.accessToken,
        accessTokenExpiresAt: received.accessTokenExpiresAt,
        user: received.user,
        context,
      };
      // A token may expire during the second HTTP round trip.
      // Never admit a stale session even for one render.
      if (!sessionHasValidScope(accepted)) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      if (isCurrent()) onAuthenticated(accepted);
    } catch (error) {
      // A password may have been correct before a later context failure.
      // Revoke that just-issued session instead of silently retaining it.
      if (received && api) {
        try {
          await api.logout(received.accessToken);
        } catch {
          // Local token is discarded regardless; server revocation unconfirmed.
        }
      }
      if (isCurrent()) {
        setPassword('');
        setNotice(describeSignInFailure(error));
      }
    } finally {
      // An obsolete response cannot release the next origin's request fence.
      if (isCurrent()) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  }

  async function signOut() {
    if (!isOperatorActionCurrent() || !session || signingOut.current ||
        currentLogoutScope.current.session !== session ||
        currentLogoutScope.current.baseUrl !== baseUrl ||
        currentLogoutScope.current.merchantId !== (selectedStore?.merchantId ?? null) ||
        currentLogoutScope.current.storeId !== (selectedStore?.storeId ?? null)) return;
    const originalBearer = session.accessToken;
    const request: LogoutRequest = {
      session, baseUrl,
      merchantId: selectedStore?.merchantId ?? null,
      storeId: selectedStore?.storeId ?? null,
      originScope: loginScope,
      originEpoch: loginScopeEpoch.current,
      loginAttemptVersion: loginAttemptVersion.current,
    };
    const mayShowRemoteResult = () => {
      const current = currentLogoutScope.current;
      // An isolated test may keep the original session prop. Production
      // advances exactly once to the local-logout null scope. A replacement
      // cashier, other origin, A-B-A, or a new login attempt must fail closed.
      const originalStillShown =
        loginScopeRef.current === request.originScope &&
        loginScopeEpoch.current === request.originEpoch &&
        current.session === request.session &&
        current.merchantId === request.merchantId &&
        current.storeId === request.storeId;
      const localLogoutShown =
        loginScopeEpoch.current === request.originEpoch + 1 &&
        loginScopeRef.current.session === null &&
        current.session === null;
      return mounted.current && logoutRequestRef.current === request &&
        current.baseUrl === request.baseUrl &&
        loginAttemptVersion.current === request.loginAttemptVersion &&
        (originalStillShown || localLogoutShown);
    };
    logoutRequestRef.current = request;
    signingOut.current = true;
    logoutIntentRef.current = null;
    setLogoutIntent(null);
    setConfirmLogout(false);
    ++generation.current;
    setPassword('');
    setNotice('Yerel oturum kapatıldı; sunucu çıkışı doğrulanıyor.');
    // Dispose of the local access token and volatile identity basket BEFORE
    // awaiting remote revoke. The original origin and token are captured.
    onLocalLogout();
    try {
      await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .logout(originalBearer);
      if (mayShowRemoteResult()) setNotice('Sunucu oturumu da iptal edildi.');
    } catch {
      if (mayShowRemoteResult()) {
        setNotice('Yerel oturum kapatıldı; sunucudaki iptal doğrulanamadı. Oturum süresini bekle veya yöneticiye bildir.');
      }
    } finally {
      // An old request must not release the newer cashier's logout gate.
      if (logoutRequestRef.current === request) {
        logoutRequestRef.current = null;
        signingOut.current = false;
      }
    }
  }

  function requestManualLogout() {
    if (!isOperatorActionCurrent() || !session || signingOut.current ||
        currentLogoutScope.current.session !== session ||
        currentLogoutScope.current.baseUrl !== baseUrl ||
        currentLogoutScope.current.merchantId !== (selectedStore?.merchantId ?? null) ||
        currentLogoutScope.current.storeId !== (selectedStore?.storeId ?? null)) return;
    if (hasUnpricedBasket) {
      const intent = {session};
      logoutIntentRef.current = intent;
      setLogoutIntent(intent);
      setConfirmLogout(true);
      return;
    }
    void signOut();
  }

  function cancelManualLogout(expected: {session: PosSessionSnapshot}) {
    if (logoutIntentRef.current !== expected) return;
    logoutIntentRef.current = null;
    setLogoutIntent(null);
    setConfirmLogout(false);
  }

  function confirmManualLogout(expected: {session: PosSessionSnapshot}) {
    if (!isOperatorActionCurrent() || logoutIntentRef.current !== expected || expected.session !== session ||
        !hasUnpricedBasket || signingOut.current) return;
    logoutIntentRef.current = null;
    setLogoutIntent(null);
    setConfirmLogout(false);
    void signOut();
  }

  if (session) {
    return (
      <View style={s.card} testID="pos-session-authenticated">
        <Text style={s.title}>İşletme ve mağaza seçimi</Text>
        <Text style={s.detail}>{session.user.displayName}</Text>
        <Text style={s.detail}>
          Mağaza listesi sunucudan doğrulanmış oturum için alındı.
          Seçim kasa, terminal veya ödeme yetkisi sağlamaz.
        </Text>
        {!valid ? (
          <Text style={s.feedback} testID="session-expired">
            Oturum süresi doldu veya sunucu kimlik kapsamı eşleşmedi.
            Mağaza seçimi kapalı. Çıkış yapıp yeniden giriş yap.
          </Text>
        ) : session.context.merchants.length === 0 ? (
          <Text style={s.feedback} testID="no-authorized-stores">
            Yetkili aktif mağaza bulunamadı. POS yöneticisinin atama yapması gerekiyor.
          </Text>
        ) : (
          session.context.merchants.map(merchant => (
            <View key={merchant.id} testID={'merchant-' + merchant.id}>
              <Text style={s.label}>{merchant.name} · {merchant.role}</Text>
              {merchant.stores.map(store => {
                const isSelected = selectedStore?.merchantId === merchant.id &&
                  selectedStore?.storeId === store.id;
                return (
                  <Pressable
                    key={store.id}
                    testID={'store-' + store.id}
                    accessibilityRole="radio"
                    accessibilityState={{checked: isSelected}}
                    accessibilityLabel={store.name + ', ' + merchant.name}
                    onPress={() => selectStoreSafely(merchant.id, store.id)}
                    style={[s.item, isSelected && s.selected]}>
                    <Text style={s.merchantName}>{merchant.name}</Text>
                    <Text style={s.storeName}>{store.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))
        )}
        {validPendingSwitch ? (
          <View testID="store-switch-basket-confirmation"
            accessibilityLiveRegion="polite" style={s.logoutWarning}>
            <Text style={s.warningTitle}>Mağaza değişirse ürün listesi silinecek</Text>
            <Text style={s.warningText}>
              {'Geçilecek mağaza: ' + validPendingSwitch.merchantName + ' / ' +
                validPendingSwitch.storeName +
                '. Kaydedilmemiş barkod sepeti ve son değişikliği geri alma geçmişi temizlenir.'}
              {' Bu işlem satış, ödeme veya HOLD durumunu değiştirmez.'}
            </Text>
            <Pressable testID="store-switch-basket-cancel"
              accessibilityRole="button"
              accessibilityLabel="Mağaza değişimini iptal et"
              onPress={() => cancelStoreSwitch(pendingStoreSwitch!)}
              style={[s.button, s.mutedButton]}>
              <Text style={[s.buttonText, s.mutedButtonText]}>Vazgeç</Text>
            </Pressable>
            <Pressable testID="store-switch-basket-confirm"
              accessibilityRole="button"
              accessibilityLabel="Sepeti temizleyip mağaza değiştir"
              onPress={() => confirmStoreSwitch(pendingStoreSwitch!)}
              style={[s.button, s.mutedButton]}>
              <Text style={[s.buttonText, s.mutedButtonText]}>
                Sepeti temizle ve mağazayı değiştir
              </Text>
            </Pressable>
          </View>
        ) : null}
        {verifiedSelectedStore && valid ? (
          <Text style={s.highlighted}>
            Seçili: {verifiedSelectedStore.merchantName} / {verifiedSelectedStore.storeName}
            {'\n'}Terminal henüz atanmadı; satış kapalı.
          </Text>
        ) : null}
        <Pressable
          testID="pos-logout-button"
          accessibilityRole="button"
          onPress={requestManualLogout}
          style={[s.button, s.mutedButton]}>
          <Text style={[s.buttonText, s.mutedButtonText]}>Oturumu kapat</Text>
        </Pressable>
        {confirmLogout && logoutIntent &&
          logoutIntentRef.current === logoutIntent &&
          logoutIntent.session === session && hasUnpricedBasket ? (
          <View
            testID="logout-basket-confirmation"
            accessibilityLiveRegion="polite"
            style={s.logoutWarning}>
            <Text style={s.warningTitle}>
              Kaydedilmemiş barkod sepeti temizlenecek
            </Text>
            <Text style={s.warningText}>
              Bu cihazdaki geçici ürün kimlikleri oturum kapanınca silinir.
              Bu uyarı ödeme/HOLD durumunu doğrulamaz; kurtarma kayıtlarını
              temizlemez veya yeniden tahsilat başlatmaz.
            </Text>
            <Pressable
              testID="logout-basket-cancel"
              accessibilityRole="button"
              accessibilityLabel="Çıkışı iptal et"
              onPress={() => cancelManualLogout(logoutIntent)}
              style={[s.button, s.mutedButton]}>
              <Text style={[s.buttonText, s.mutedButtonText]}>
                Çıkışı iptal et
              </Text>
            </Pressable>
            <Pressable
              testID="logout-basket-confirm"
              accessibilityRole="button"
              accessibilityLabel="Sepeti temizleyip çık"
              onPress={() => confirmManualLogout(logoutIntent)}
              style={[s.button, s.mutedButton]}>
              <Text style={[s.buttonText, s.mutedButtonText]}>
                Sepeti temizleyip çık
              </Text>
            </Pressable>
          </View>
        ) : null}
        {!!notice && <Text style={s.feedback}>{notice}</Text>}
      </View>
    );
  }

  return (
    <View style={s.card} testID="pos-session-login">
      <Text style={s.title}>POS kullanıcı girişi</Text>
      <Text style={s.detail}>
        Yalnızca önceden yetkilendirilmiş e-posta hesabı.
        Kayıt ve parola sıfırlama bu uygulamada açık değil.
      </Text>
      {!baseUrl.trim() ? (
        <Text style={s.feedback}>
          Önce Ayarlar ekranına HTTPS sunucu adresini gir.
        </Text>
      ) : null}
      <Text style={s.label}>E-posta</Text>
      <TextInput
        testID="pos-login-email"
        accessibilityLabel="POS kullanıcı e-posta adresi"
        value={email}
        onChangeText={changeEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        maxLength={254}
        placeholder="operator@example.com"
        placeholderTextColor={palette.muted}
        editable={!busy}
        style={s.input}
      />
      <Text style={s.label}>Şifre</Text>
      <TextInput
        testID="pos-login-password"
        accessibilityLabel="POS kullanıcı şifresi"
        value={password}
        onChangeText={changePassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={256}
        editable={!busy}
        style={s.input}
      />
      <Pressable
        testID="pos-login-submit"
        accessibilityLabel="POS oturum aç"
        accessibilityRole="button"
        accessibilityState={{disabled: !canSignIn}}
        disabled={!canSignIn}
        onPress={() => {void signIn();}}
        style={[s.button, !canSignIn && s.disabled]}>
        <Text style={s.buttonText}>
          {busy ? 'Oturum doğrulanıyor…' : 'Giriş yap'}
        </Text>
      </Pressable>
      {!!notice && (
        <Text accessibilityLiveRegion="polite" style={s.feedback}>{notice}</Text>
      )}
      <Text style={s.detail}>
        Token ve parola diske kaydedilmez. Oturum yalnızca uygulama açıkken geçerlidir.
        Kart tahsilatı ve POS cihazı kullanımı kapalıdır.
      </Text>
    </View>
  );
}
