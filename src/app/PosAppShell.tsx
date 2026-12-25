import React, {useReducer, useRef, useState} from 'react';
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {getPosPalette, layoutTokens, space, type PosPalette} from '../design-system/posTheme';
import ConnectivityPanel from '../features/connectivity/ConnectivityPanel';
import CashierConnectivityBanner from '../features/connectivity/CashierConnectivityBanner';
import RetailDemoPanel from '../features/retail-demo/RetailDemoPanel';
import DeviceDiagnosticsPanel from '../features/device/DeviceDiagnosticsPanel';
import SaleRecoveryIndicator from '../features/recovery/SaleRecoveryIndicator';
import SaleRecoveryQueryPanel from '../features/recovery/SaleRecoveryQueryPanel';
import CatalogPanel from '../features/catalog/CatalogPanel';
import InternalProductAdminPanel from '../features/catalog/InternalProductAdminPanel';
import InternalCatalogListPanel from '../features/catalog/InternalCatalogListPanel';
import PriceLookupPanel from '../features/price-lookup/PriceLookupPanel';
import type {CashierDraftEvidence} from '../features/cashier/cashierDraftEvidence';
import CashierWorkspace from '../features/cashier/CashierWorkspace';
import CashierKeyboardAwareDock from '../features/cashier/CashierKeyboardAwareDock';
import {
  basketHistoryReducer, initialBasketHistory, type BasketHistoryAction,
} from '../features/catalog/basketHistoryModel';
import PosSessionPanel from '../features/session/PosSessionPanel';
import CashierScopeStrip from '../features/session/CashierScopeStrip';
import {describeCashierScope} from '../features/session/cashierScopeModel';
import OwnerRosterPanel from '../features/session/OwnerRosterPanel';
import OwnerAuditHistoryPanel from '../features/session/OwnerAuditHistoryPanel';
import ReconciliationReviewPanel from '../features/session/ReconciliationReviewPanel';
import DaySalesReportPanel from '../features/session/DaySalesReportPanel';
import FinancialReviewPanel from '../features/session/FinancialReviewPanel';
import {usePosSessionExpiry} from '../features/session/usePosSessionExpiry';
import {
  sessionHasValidScope, type PosSessionSnapshot, type PosStoreSelection,
} from '../features/session/posSessionModel';
import {
  getPosViewport,
  PLANNED_OPERATIONS,
  type PosRoute,
} from './navigation/posNavigation';
import PosNavigationMenu from './navigation/PosNavigationMenu';
import {resolveVisiblePosRoute, visiblePosRoutes} from './navigation/posNavigationPolicy';

type BasketNativeEventScope = Readonly<{
  session: PosSessionSnapshot | null;
  accessToken: string | null;
  actorId:string|null;
  expiresAt:string|null;
  context:PosSessionSnapshot['context']|null;
  role:string|null;
  merchantId: string | null;
  storeId: string | null;
  baseUrl: string;
  route: PosRoute;
}>;

function stylesFor(p: PosPalette, tablet: boolean) {
  return StyleSheet.create({
    safe: {flex: 1, backgroundColor: p.canvas},
    shell: {flex: 1, flexDirection: tablet ? 'row' : 'column'},
    sidebar: {
      width: layoutTokens.sidebarWidth,
      backgroundColor: p.surface,
      padding: space.lg,
      borderRightWidth: 1,
      borderRightColor: p.border,
    },
    sidebarNav: {marginTop: space.xxl},
    // Allow the full tablet menu to remain reachable on a short display
    // when Android font scaling expands every row and accessible hint.
    sidebarScroll: {flexShrink: 1, minHeight: 0},
    body: {flex: 1, minWidth: 0},
    topbar: {
      minHeight: 80,
      paddingHorizontal: space.xl,
      justifyContent: 'center',
      borderBottomWidth: 1,
      borderBottomColor: p.border,
      backgroundColor: p.surface,
    },
    logo: {color: p.accent, fontWeight: '800', fontSize: 21, letterSpacing: 0.5},
    eyebrow: {
      color: p.muted,
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.4,
      marginTop: space.xs,
    },
    scroll: {flexGrow: 1, padding: space.xl, alignItems: 'center'},
    content: {width: '100%', maxWidth: layoutTokens.maxContentWidth},
    title: {fontSize: tablet ? 30 : 26, fontWeight: '800', color: p.ink},
    subtitle: {
      marginTop: space.sm,
      fontSize: 16,
      color: p.muted,
      lineHeight: 24,
    },
    sectionTitle: {
      marginTop: space.xxl,
      marginBottom: space.md,
      color: p.ink,
      fontSize: 18,
      fontWeight: '800',
    },
    banner: {
      padding: space.lg,
      marginTop: space.xl,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: p.border,
      backgroundColor: p.surface,
    },
    bannerTitle: {fontSize: 16, fontWeight: '800', color: p.ink},
    bannerBody: {
      color: p.muted,
      marginTop: space.sm,
      fontSize: 14,
      lineHeight: 22,
    },
    card: {
      padding: space.lg,
      backgroundColor: p.surface,
      borderColor: p.border,
      borderWidth: 1,
      borderRadius: 16,
      marginBottom: space.md,
    },
    cardTitle: {color: p.ink, fontSize: 16, fontWeight: '700'},
    cardDetail: {
      marginTop: space.sm,
      color: p.muted,
      fontSize: 14,
      lineHeight: 21,
    },
    badge: {
      alignSelf: 'flex-start',
      paddingVertical: space.xs,
      paddingHorizontal: space.sm,
      backgroundColor: p.cautionSoft,
      borderRadius: 8,
      marginTop: space.md,
    },
    badgeText: {color: p.caution, fontSize: 12, fontWeight: '800'},
    basketUndo: {
      minHeight: layoutTokens.minTouchTarget,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: p.surfaceAlt,
      borderColor: p.border,
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: space.lg,
      marginTop: space.lg,
      marginBottom: space.sm,
    },
    basketUndoText: {color: p.ink, fontWeight: '800', fontSize: 15},
    basketUndoDisabled: {opacity: 0.45},
    footer: {
      marginTop: space.xxl,
      paddingTop: space.lg,
      borderTopColor: p.border,
      borderTopWidth: 1,
      fontSize: 12,
      color: p.muted,
      lineHeight: 18,
    },
  });
}

export default function PosAppShell() {
  const {width, fontScale} = useWindowDimensions();
  const tablet = getPosViewport(width) === 'tablet';
  const scheme = useColorScheme();
  const palette = getPosPalette(scheme);
  const s = stylesFor(palette, tablet);
  const [route, setRoute] = useState<PosRoute>('home');
  const [baseUrl, setBaseUrl] = useState('');
  const [session, setSession] = useState<PosSessionSnapshot | null>(null);
  const [selectedStore, setSelectedStore] = useState<PosStoreSelection | null>(null);
  const [draftEvidence,setDraftEvidence]=useState<Readonly<{scope:BasketNativeEventScope;value:CashierDraftEvidence|null}>|null>(null);
  const [basket, dispatchBasket] = useReducer(basketHistoryReducer, initialBasketHistory);
  const [sessionNotice, setSessionNotice] = useState('');
  const sessionRef = useRef<PosSessionSnapshot | null>(null);
  const cashierScoped = describeCashierScope(session, selectedStore).status === 'STORE_SELECTED';
  const availableRoutes = visiblePosRoutes(session, selectedStore);
  // A role/scope downgrade cannot leave the previous Kasa or Fiyat Gör
  // screen mounted, even during the render before state change effects.
  const activeRoute = resolveVisiblePosRoute(route, availableRoutes);
  // AppShell is the last line of defence for its one volatile basket reducer.
  // A retained child/native callback must never mutate a *new* cashier's
  // basket, even if the old screen was unmounted before React repainted.
  // Capture bearer/store/route by VALUE, not only a reused session pointer.
  const nextBasketScope: BasketNativeEventScope = {
    session, accessToken: session?.accessToken ?? null,
    actorId:session?.user?.id??null,expiresAt:session?.accessTokenExpiresAt??null,context:session?.context??null,
    role:session?.context?.merchants?.find(m=>m.id===selectedStore?.merchantId)?.role??null,
    merchantId: selectedStore?.merchantId ?? null,
    storeId: selectedStore?.storeId ?? null, baseUrl, route: activeRoute,
  };
  const basketScopeRef = useRef<BasketNativeEventScope>(nextBasketScope);
  const priorBasketScope = basketScopeRef.current;
  if (priorBasketScope.session !== nextBasketScope.session ||
      priorBasketScope.accessToken !== nextBasketScope.accessToken ||
      priorBasketScope.actorId!==nextBasketScope.actorId||priorBasketScope.expiresAt!==nextBasketScope.expiresAt||
      priorBasketScope.context!==nextBasketScope.context||priorBasketScope.role!==nextBasketScope.role||
      priorBasketScope.merchantId !== nextBasketScope.merchantId ||
      priorBasketScope.storeId !== nextBasketScope.storeId ||
      priorBasketScope.baseUrl !== nextBasketScope.baseUrl ||
      priorBasketScope.route !== nextBasketScope.route) {
    basketScopeRef.current = nextBasketScope;
  }
  const boundBasketScope = basketScopeRef.current;
  const basketRef = useRef(basket);
  basketRef.current = basket;

  function revokeBasketHandlers() {
    // New identity EVEN when the next session/store has identical IDs.
    basketScopeRef.current = {...basketScopeRef.current};
  }

  function dispatchIfCurrentBasket(action: BasketHistoryAction) {
    if (basketScopeRef.current !== boundBasketScope ||
        sessionRef.current !== session || !sessionHasValidScope(session) ||
        !cashierScoped || activeRoute !== 'operations' ||
        !visiblePosRoutes(session, selectedStore).includes('operations') ||
        session?.accessToken !== boundBasketScope.accessToken ||
        selectedStore?.merchantId !== boundBasketScope.merchantId ||
        selectedStore?.storeId !== boundBasketScope.storeId ||
        baseUrl !== boundBasketScope.baseUrl) return;
    dispatchBasket(action);
  }

  function selectRoute(requested: PosRoute) {
    // Menu and workspace shortcuts share the shell's native event scope.
    // Logout, store/origin change and route transitions retire old callbacks
    // synchronously, even before React commits the next screen.
    if (basketScopeRef.current !== boundBasketScope ||
        sessionRef.current !== session) return;
    // Re-evaluate expiry and canonical role at dispatch, not only at render.
    const next = resolveVisiblePosRoute(requested, visiblePosRoutes(session, selectedStore));
    if (next !== activeRoute) revokeBasketHandlers();
    setRoute(next);
  }

  usePosSessionExpiry(session, expired => {
    // Ignore an obsolete timer from a previous login/logout generation.
    if (sessionRef.current !== expired) return;
    revokeBasketHandlers();
    sessionRef.current = null;
    setSession(null);
    setSelectedStore(null);
    setRoute('home');
    dispatchBasket({type: 'reset'});
    setSessionNotice('Oturum süresi doldu. Tekrar giriş yap.');
  });

  function changeBaseUrl(value: string) {
    // Never reuse a live access token across two different origins.
    if (sessionRef.current) return;
    revokeBasketHandlers();
    setBaseUrl(value);
    setSelectedStore(null);
    dispatchBasket({type: 'reset'});
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
        <StatusBar
          barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'}
        />
        <View style={s.shell}>
          {tablet ? (
            <View style={s.sidebar}>
              <Text style={s.logo}>FAC POS</Text>
              <Text style={s.eyebrow}>MOBİL TERMİNAL</Text>
              <ScrollView
                testID="tablet-navigation-scroll"
                style={s.sidebarScroll}
                contentContainerStyle={s.sidebarNav}
                showsVerticalScrollIndicator={true}>
                <PosNavigationMenu
                  route={activeRoute}
                  tablet={tablet}
                  fontScale={fontScale}
                  palette={palette}
                  onSelectRoute={selectRoute}
                  visibleRoutes={availableRoutes}
                />
              </ScrollView>
            </View>
          ) : null}
          <View style={s.body}>
            <View style={s.topbar}>
              {!tablet ? <Text style={s.logo}>FAC POS</Text> : null}
              <Text style={s.eyebrow}>
                GELİŞTİRME ÖNİZLEMESİ · FİNANSAL İŞLEMLER KAPALI
              </Text>
              <CashierScopeStrip
                palette={palette}
                session={session}
                selectedStore={selectedStore}
              />
            </View>
            <ScrollView contentContainerStyle={s.scroll}>
              <View style={s.content}>
                <SaleRecoveryIndicator palette={palette}/>
                {activeRoute === 'home' ? (
                  <View testID="screen-home">
                    <Text style={s.title} accessibilityRole="header" testID="screen-home-heading">Başlangıç</Text>
                    <Text style={s.subtitle}>
                      Yeni FAC POS uygulamasının hazırlık ekranı. Gerçek satış veya ödeme yapılamaz.
                    </Text>
                    <View style={s.banner}>
                      <Text style={s.bannerTitle}>Terminal henüz etkinleştirilmedi</Text>
                      <Text style={s.bannerBody}>
                        İşletme ve mağaza listesi doğrulanmış POS oturumundan okunur.
                        Terminal, ödeme ve kasa aktivasyonu henüz kapalıdır.
                      </Text>
                    </View>
                    {sessionNotice ? (
                      <View style={s.banner} testID="session-expiry-notice"
                        accessibilityLiveRegion="polite">
                        <Text style={s.bannerTitle}>{sessionNotice}</Text>
                      </View>
                    ) : null}
                    <PosSessionPanel
                      palette={palette}
                      baseUrl={baseUrl}
                      session={session}
                      selectedStore={selectedStore}
                      hasUnpricedBasket={basket.lines.length > 0}
                      onAuthenticated={result => {
                        revokeBasketHandlers();
                        sessionRef.current = result;
                        setSession(result);
                        setSelectedStore(null);
                        setRoute('home');
                        dispatchBasket({type: 'reset'});
                        setSessionNotice('');
                      }}
                      onLocalLogout={() => {
                        revokeBasketHandlers();
                        sessionRef.current = null;
                        setSession(null);
                        setSelectedStore(null);
                        setRoute('home');
                        dispatchBasket({type: 'reset'});
                        setSessionNotice('');
                      }}
                      onSelect={store => {
                        // A repeated checked radio choice cannot erase the local draft.
                        if (selectedStore?.merchantId === store.merchantId &&
                            selectedStore?.storeId === store.storeId) return;
                        revokeBasketHandlers();
                        setSelectedStore(store);
                        setRoute('home');
                        // Keep the original forced reset for a real scope switch.
                        dispatchBasket({type: 'reset'});
                      }}
                    />
                    {session && selectedStore && sessionHasValidScope(session) &&
                      session.context.merchants.some(m =>
                        m.id === selectedStore.merchantId &&
                        (m.role === 'OWNER' || m.role === 'MANAGER') &&
                        m.stores.some(store => store.id === selectedStore.storeId)) ? (
                        <>
                          <InternalProductAdminPanel
                            key={'internal-product:' + session.user.id + ':' +
                              selectedStore.merchantId + ':' + selectedStore.storeId}
                            palette={palette} baseUrl={baseUrl} session={session}
                            merchantId={selectedStore.merchantId}
                            storeId={selectedStore.storeId}
                          />
                          <InternalCatalogListPanel
                            key={'internal-list:' + session.user.id + ':' +
                              selectedStore.merchantId + ':' + selectedStore.storeId}
                            palette={palette} baseUrl={baseUrl} session={session}
                            merchantId={selectedStore.merchantId}
                            storeId={selectedStore.storeId}
                          />
                        </>
                      ) : null}
                    {session && selectedStore &&
                      session.context.merchants.some(m =>
                        m.id === selectedStore.merchantId && m.role === 'OWNER') ? (
                        <>
                          <OwnerRosterPanel
                            key={'roster:' + session.user.id + ':' + selectedStore.merchantId + ':' + selectedStore.storeId}
                            palette={palette} baseUrl={baseUrl} session={session}
                            merchantId={selectedStore.merchantId}
                            storeId={selectedStore.storeId}
                          />
                          <OwnerAuditHistoryPanel
                            key={'audit:' + session.user.id + ':' + selectedStore.merchantId + ':' + selectedStore.storeId}
                            palette={palette} baseUrl={baseUrl} session={session}
                            merchantId={selectedStore.merchantId}
                            storeId={selectedStore.storeId}
                          />
                        </>
                      ) : null}
                    {session && selectedStore ? (
                      <ReconciliationReviewPanel
                        key={'reconciliation:' + session.user.id + ':' + selectedStore.merchantId + ':' + selectedStore.storeId}
                        palette={palette} baseUrl={baseUrl} session={session}
                        merchantId={selectedStore.merchantId} storeId={selectedStore.storeId}
                      />
                    ) : null}
                    {session && selectedStore ? (
                      <DaySalesReportPanel
                        key={'day-sales:' + session.user.id + ':' + selectedStore.merchantId + ':' + selectedStore.storeId}
                        palette={palette} baseUrl={baseUrl} session={session}
                        merchantId={selectedStore.merchantId} storeId={selectedStore.storeId}
                      />
                    ) : null}
                    {session && selectedStore ? (
                      <FinancialReviewPanel
                        key={'financial-review:' + session.user.id + ':' + selectedStore.merchantId + ':' + selectedStore.storeId}
                        palette={palette} baseUrl={baseUrl} session={session}
                        merchantId={selectedStore.merchantId} storeId={selectedStore.storeId}
                      />
                    ) : null}
                    {session && selectedStore ? (
                      <SaleRecoveryQueryPanel
                        key={'sale-recovery:'+session.user.id+':'+selectedStore.merchantId+':'+selectedStore.storeId}
                        palette={palette} baseUrl={baseUrl} session={session}
                        merchantId={selectedStore.merchantId} storeId={selectedStore.storeId}
                      />
                    ) : null}
                    <Text style={s.sectionTitle} accessibilityRole="header">Kurulum durumu</Text>
                    <View style={s.card}>
                      <Text style={s.cardTitle}>Uygulama kabuğu</Text>
                      <Text style={s.cardDetail}>
                        Telefon/tablet yerleşimi, gezinme ve erişilebilir dokunma alanları hazır.
                      </Text>
                    </View>
                    <View style={s.card}>
                      <Text style={s.cardTitle}>Backend ve kimlik</Text>
                      <Text style={s.cardDetail}>
                        Oturum açma ve yetkili mağaza seçimi yalnızca staging'de çalışabilecek.
                        Terminal güveni ve satış yetkisi henüz etkin değil.
                      </Text>
                    </View>
                    <View style={s.card}>
                      <Text style={s.cardTitle}>Çevrimdışı kayıt</Text>
                      <Text style={s.cardDetail}>
                        SQLite satış kurtarma kontrolü salt okunur. Ödeme ve yeniden gönderim kapalıdır.
                      </Text>
                    </View>
                  </View>
                ) : activeRoute === 'operations' ? (
                  <View testID="screen-operations">
                    <Text style={s.title} accessibilityRole="header" testID="screen-operations-heading">Kasa</Text>
                    <Text style={s.subtitle}>
                      Barkod doğrula, ürün kimliklerini sepete al. Fiyatlı satış ve tahsilat
                      yalnızca onaylı sunucu ve cihaz sözleşmeleriyle açılacak.
                    </Text>
                    <CashierConnectivityBanner palette={palette} baseUrl={baseUrl} />
                    <CashierWorkspace
                      palette={palette}
                      viewportWidth={width}
                      tablet={tablet}
                      fontScale={fontScale}
                      scoped={cashierScoped}
                      inlineSummaryMode={tablet ? 'full' : 'recent-only'}
                      lines={basket.lines}
                      draftEvidence={draftEvidence?.scope===boundBasketScope?draftEvidence.value:null}
                      onOpenPriceLookup={() => selectRoute('price-lookup')}>
                    {session && selectedStore ? (
                      <Pressable
                        testID="basket-undo-last"
                        accessibilityRole="button"
                        accessibilityLabel="Son ürün veya adet değişikliğini geri al"
                        accessibilityHint="Liste temizleme, terminal değişikliği ve sunucudan geri yükleme geri alınamaz"
                        accessibilityState={{disabled: basket.previous === null}}
                        disabled={basket.previous === null}
                        onPress={() => {
                          // An old enabled/disabled undo button cannot undo a
                          // newer basket edit even inside the same cashier scope.
                          if (basket.previous === null ||
                              basketRef.current.previous !== basket.previous) return;
                          dispatchIfCurrentBasket({type: 'undo'});
                        }}
                        style={[s.basketUndo, basket.previous === null && s.basketUndoDisabled]}>
                        <Text style={s.basketUndoText}>Son ürün değişikliğini geri al</Text>
                      </Pressable>
                    ) : null}
                    <CatalogPanel
                      key={(session?.user.id ?? 'signed-out') + ':' + (selectedStore?.storeId ?? 'no-store')}
                      palette={palette}
                      baseUrl={baseUrl}
                      session={session}
                      selectedStore={selectedStore}
                      lines={basket.lines}
                      onAdd={item => dispatchIfCurrentBasket({type: 'add', item})}
                      onBatchAdd={items => dispatchIfCurrentBasket({type: 'batch-add', items})}
                      onQuantity={(barcode, quantity) =>
                        dispatchIfCurrentBasket({type: 'quantity', barcode, quantity})}
                      onClear={() => dispatchIfCurrentBasket({type: 'clear'})}
                      onReplace={items => dispatchIfCurrentBasket({type: 'restore', lines: items})}
                      onDraftEvidence={value=>{
                        if(basketScopeRef.current===boundBasketScope&&sessionRef.current===session&&
                          activeRoute==='operations'&&cashierScoped&&sessionHasValidScope(session)&&
                          session?.accessToken===boundBasketScope.accessToken&&session?.user.id===boundBasketScope.actorId&&
                          session?.accessTokenExpiresAt===boundBasketScope.expiresAt&&session?.context===boundBasketScope.context&&
                          session?.context.merchants.find(m=>m.id===boundBasketScope.merchantId)?.role===boundBasketScope.role)
                          setDraftEvidence({scope:boundBasketScope,value});
                      }}
                    />
                    </CashierWorkspace>
                    <Text style={s.sectionTitle} accessibilityRole="header">Diğer planlanan işlemler</Text>
                    {PLANNED_OPERATIONS.map(item => (
                      <View key={item.title} style={s.card}>
                        <Text style={s.cardTitle}>{item.title}</Text>
                        <Text style={s.cardDetail}>{item.detail}</Text>
                        <View style={s.badge}>
                          <Text style={s.badgeText}>HENÜZ KULLANILAMIYOR</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                ) : activeRoute === 'price-lookup' ? (
                  <View testID="screen-price-lookup">
                    <PriceLookupPanel
                      key={(session?.user.id ?? 'signed-out') + ':' +
                        (selectedStore?.merchantId ?? 'no-merchant') + ':' +
                        (selectedStore?.storeId ?? 'no-store')}
                      palette={palette}
                      baseUrl={baseUrl}
                      session={session}
                      selectedStore={selectedStore}
                    />
                  </View>
                ) : (
                  <View testID="screen-settings">
                    <Text style={s.title} accessibilityRole="header" testID="screen-settings-heading">Ayarlar</Text>
                    <Text style={s.subtitle}>
                      Mevcut sürümün teknik durumu. Üretim veya ödeme yapılandırması içermez.
                    </Text>
                    <Text style={s.sectionTitle} accessibilityRole="header">Sistem bilgisi</Text>
                    <View style={s.card}>
                      <Text style={s.cardTitle}>Uygulama</Text>
                      <Text style={s.cardDetail}>FAC POS Mobile · React Native CLI · TypeScript</Text>
                    </View>
                    <ConnectivityPanel
                      palette={palette}
                      baseUrl={baseUrl}
                      onBaseUrlChange={changeBaseUrl}
                      locked={session !== null}
                    />
                    <View style={s.card}>
                      <Text style={s.cardTitle}>Oturum</Text>
                      <Text style={s.cardDetail}>
                        Giriş ve yetkili mağaza seçimi Başlangıç ekranında.
                        Ping sonucu oturum açmaz; terminal veya ödeme izni vermez.
                      </Text>
                    </View>
                    <DeviceDiagnosticsPanel palette={palette} />
                    {__DEV__?<RetailDemoPanel palette={palette}/>:null}
                  </View>
                )}
                <Text style={s.footer}>
                  Bu önizleme satış, tahsilat, iade, mali fiş veya mutabakat başlatmaz.
                  Finansal durumları simüle etmez.
                </Text>
              </View>
            </ScrollView>
            {activeRoute === 'operations' && !tablet ? (
              <CashierKeyboardAwareDock
                fontScale={fontScale}
                palette={palette}
                scoped={cashierScoped}
                lines={basket.lines}
              />
            ) : null}
            {!tablet ? (
              <PosNavigationMenu
                route={activeRoute}
                tablet={tablet}
                fontScale={fontScale}
                palette={palette}
                onSelectRoute={selectRoute}
                visibleRoutes={availableRoutes}
              />
            ) : null}
          </View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
