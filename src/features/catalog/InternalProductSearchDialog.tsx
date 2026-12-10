import React, {useEffect, useRef, useState} from 'react';
import {
  AppState, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  sessionHasValidScope, type PosSessionSnapshot, type PosStoreSelection,
} from '../session/posSessionModel';
import {resolveVerifiedTerminalStore} from '../terminal/terminalScopeModel';
import InternalTerminalSearchPanel from './InternalTerminalSearchPanel';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  store: PosStoreSelection; terminalId: string;
}>;
type Scope = Readonly<{
  session: PosSessionSnapshot; context: PosSessionSnapshot['context'];
  userId: string; bearer: string; expiresAt: string; role: string;
  merchantId: string; storeId: string; terminalId: string; baseUrl: string;
}>;
type OpenIntent = Readonly<{scope: Scope; serial: number}>;

/**
 * LEG-013 read-only identity lookup in an explicit, dismissible dialog.
 * Mounted only by the cashier's eligible-terminal branch. No sale callback.
 */
export default function InternalProductSearchDialog({
  palette, baseUrl, session, store, terminalId,
}: Props) {
  const role = session.context.merchants.find(
    merchant => merchant.id === store.merchantId)?.role ?? '';
  const proposed: Scope = {
    session, context: session.context, userId: session.user.id,
    bearer: session.accessToken, expiresAt: session.accessTokenExpiresAt,
    role, merchantId: store.merchantId, storeId: store.storeId,
    terminalId, baseUrl,
  };
  const scopeRef = useRef<Scope>(proposed);
  const old = scopeRef.current;
  if (old.session !== proposed.session || old.context !== proposed.context ||
      old.userId !== proposed.userId || old.bearer !== proposed.bearer ||
      old.expiresAt !== proposed.expiresAt || old.role !== proposed.role ||
      old.merchantId !== proposed.merchantId || old.storeId !== proposed.storeId ||
      old.terminalId !== proposed.terminalId || old.baseUrl !== proposed.baseUrl) {
    scopeRef.current = proposed;
  }
  const scope = scopeRef.current;
  const [intent, setIntent] = useState<OpenIntent | null>(null);
  const intentRef = useRef<OpenIntent | null>(null);
  const serialRef = useRef(0);
  // A serial in state forces fresh button handlers after every open/close.
  const [renderSerial, setRenderSerial] = useState(0);
  const mounted = useRef(true);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const foregroundRef = useRef(foreground);
  const inForeground = () => foregroundRef.current && AppState.currentState === 'active';

  const current = () => {
    const verified = resolveVerifiedTerminalStore(session, store);
    const merchant = session.context.merchants.find(
      m => m.id === scope.merchantId);
    return mounted.current && scopeRef.current === scope &&
      !!verified && sessionHasValidScope(session) && UUID.test(terminalId) &&
      (merchant?.role === 'OWNER' || merchant?.role === 'MANAGER' ||
       merchant?.role === 'CASHIER') &&
      merchant.role === scope.role &&
      verified.merchantId === scope.merchantId &&
      verified.storeId === scope.storeId &&
      session.context === scope.context &&
      session.user.id === scope.userId && session.accessToken === scope.bearer &&
      session.accessTokenExpiresAt === scope.expiresAt &&
      baseUrl === scope.baseUrl && terminalId === scope.terminalId;
  };
  const allowed = current();
  const active = allowed && foreground && inForeground() && intent?.scope === scope && intentRef.current === intent
    ? intent : null;

  function dismiss() {
    serialRef.current++;
    intentRef.current = null;
    setIntent(null);
    setRenderSerial(serialRef.current);
  }

  useEffect(() => {
    // A→B→A reuse of the same session object must never restore the old dialog.
    dismiss();
  }, [session, session.context, session.user.id,
    session.accessToken, session.accessTokenExpiresAt, role,
    store.merchantId, store.storeId, terminalId, baseUrl]);
  useEffect(() => {
    const updateForeground = (isActive: boolean) => {
      if (!mounted.current || foregroundRef.current === isActive) return;
      foregroundRef.current = isActive;
      setForeground(isActive);
      // Both edges retire old native handlers. Foreground never auto-opens.
      dismiss();
    };
    const subscription = AppState.addEventListener('change', state => {
      updateForeground(state === 'active');
    });
    updateForeground(AppState.currentState === 'active');
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    const alive = mounted;
    alive.current = true;
    return () => {
      alive.current = false;
      intentRef.current = null;
    };
  }, []);

  function open() {
    if (!current() || !inForeground() || intentRef.current || renderSerial !== serialRef.current) return;
    const next: OpenIntent = {scope, serial: ++serialRef.current};
    intentRef.current = next;
    setIntent(next);
    setRenderSerial(serialRef.current);
  }
  function close(opened: OpenIntent) {
    // Old Android back or old Close callback must not close a newly opened dialog.
    if (!current() || intentRef.current !== opened ||
        serialRef.current !== opened.serial) return;
    dismiss();
  }

  if (!allowed) return null;
  const s = StyleSheet.create({
    trigger: {minHeight: layoutTokens.minTouchTarget, borderRadius: 10,
      backgroundColor: palette.surfaceAlt, borderColor: palette.border,
      borderWidth: 1, justifyContent: 'center', alignItems: 'center',
      paddingHorizontal: space.lg, marginTop: space.lg},
    triggerText: {color: palette.ink, fontSize: 16, fontWeight: '800'},
    backdrop: {flex: 1, backgroundColor: 'rgba(0,0,0,0.65)',
      justifyContent: 'center', padding: space.md},
    surface: {backgroundColor: palette.canvas, borderRadius: 16,
      borderColor: palette.border, borderWidth: 1,
      width: '100%', maxWidth: 780, maxHeight: '92%', alignSelf: 'center',
      padding: space.md},
    title: {color: palette.ink, fontWeight: '800', fontSize: 18},
    hint: {color: palette.muted, lineHeight: 21, marginTop: space.sm},
    scroll: {flexGrow: 0},
  });
  return (
    <View testID="internal-product-search-launcher">
      <Pressable testID="internal-product-search-open"
        accessibilityRole="button"
        accessibilityLabel="Ürün arama penceresini aç"
        disabled={!foreground || !inForeground()}
        accessibilityState={{disabled: !foreground || !inForeground()}}
        onPress={open} style={[s.trigger, !foreground && {opacity: 0.45}]}>
        <Text style={s.triggerText}>Ürün ara (kimlik önizlemesi)</Text>
      </Pressable>
      {active ? (
        <Modal transparent visible animationType="slide"
          onRequestClose={() => close(active)}>
          <View testID="internal-product-search-dialog"
            style={s.backdrop} accessibilityViewIsModal>
            <View style={s.surface}>
              <Text style={s.title}>Ürün arama penceresi</Text>
              <Text style={s.hint}>
                Yalnız sunucudan doğrulanan ürün kimlikleri görüntülenir.
                Fiyat, stok ve sepete ekleme işlemleri kapalıdır.
              </Text>
              <ScrollView keyboardShouldPersistTaps="handled"
                style={s.scroll} testID="internal-product-search-scroll">
                <InternalTerminalSearchPanel
                  palette={palette} baseUrl={baseUrl} session={session}
                  store={store} terminalId={terminalId}/>
              </ScrollView>
              <Pressable testID="internal-product-search-close"
                accessibilityRole="button"
                accessibilityLabel="Ürün arama penceresini kapat"
                onPress={() => close(active)} style={s.trigger}>
                <Text style={s.triggerText}>Vazgeç / Kapat</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}
