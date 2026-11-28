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
import SaleRecoveryIndicator from '../features/recovery/SaleRecoveryIndicator';
import SaleRecoveryQueryPanel from '../features/recovery/SaleRecoveryQueryPanel';
import CatalogPanel from '../features/catalog/CatalogPanel';
import PriceLookupPanel from '../features/price-lookup/PriceLookupPanel';
import CashierOverview from '../features/cashier/CashierOverview';
import {
  basketHistoryReducer, initialBasketHistory,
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
import type {
  PosSessionSnapshot,
  PosStoreSelection,
} from '../features/session/posSessionModel';
import {
  getPosViewport,
  NAV_ITEMS,
  PLANNED_OPERATIONS,
  type PosRoute,
} from './navigation/posNavigation';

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
    navBar: {
      flexDirection: tablet ? 'column' : 'row',
      padding: space.sm,
      borderTopWidth: tablet ? 0 : 1,
      borderTopColor: p.border,
      backgroundColor: p.surface,
    },
    navItem: {
      minHeight: layoutTokens.minTouchTarget,
      flex: tablet ? undefined : 1,
      alignItems: tablet ? 'flex-start' : 'center',
      justifyContent: 'center',
      paddingHorizontal: space.md,
      borderRadius: 12,
      marginBottom: tablet ? space.sm : 0,
    },
    navSelected: {backgroundColor: p.accentSoft},
    navText: {
      fontSize: 14,
      fontWeight: '700',
      color: p.muted,
    },
    navTextSelected: {color: p.accent},
    navHint: {
      color: p.muted,
      fontSize: 12,
      marginTop: space.xs,
    },
    cashierWorkspace: {
      width: '100%',
      flexDirection: tablet ? 'row-reverse' : 'column',
      alignItems: 'flex-start',
      gap: space.lg,
    },
    cashierCatalog: {
      width: tablet ? undefined : '100%',
      flex: tablet ? 1 : undefined,
      minWidth: 0,
    },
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
  const {width} = useWindowDimensions();
  const tablet = getPosViewport(width) === 'tablet';
  const scheme = useColorScheme();
  const palette = getPosPalette(scheme);
  const s = stylesFor(palette, tablet);
  const [route, setRoute] = useState<PosRoute>('home');
  const [baseUrl, setBaseUrl] = useState('');
  const [session, setSession] = useState<PosSessionSnapshot | null>(null);
  const [selectedStore, setSelectedStore] = useState<PosStoreSelection | null>(null);
  const [basket, dispatchBasket] = useReducer(basketHistoryReducer, initialBasketHistory);
  const [sessionNotice, setSessionNotice] = useState('');
  const sessionRef = useRef<PosSessionSnapshot | null>(null);

  usePosSessionExpiry(session, expired => {
    // Ignore an obsolete timer from a previous login/logout generation.
    if (sessionRef.current !== expired) return;
    sessionRef.current = null;
    setSession(null);
    setSelectedStore(null);
    dispatchBasket({type: 'reset'});
    setSessionNotice('Oturum süresi doldu. Tekrar giriş yap.');
  });

  function changeBaseUrl(value: string) {
    // Never reuse a live access token across two different origins.
    if (sessionRef.current) return;
    setBaseUrl(value);
    setSelectedStore(null);
    dispatchBasket({type: 'reset'});
  }

  function menu() {
    return (
      <View style={s.navBar} accessibilityLabel="Ana gezinme">
        {NAV_ITEMS.map(item => {
          const selected = route === item.id;
          return (
            <Pressable
              key={item.id}
              testID={'nav-' + item.id}
              accessibilityRole="tab"
              accessibilityLabel={item.title}
              accessibilityState={{selected}}
              accessibilityHint={item.hint}
              onPress={() => setRoute(item.id)}
              style={[s.navItem, selected && s.navSelected]}>
              <Text style={[s.navText, selected && s.navTextSelected]}>
                {item.title}
              </Text>
              {tablet ? <Text style={s.navHint}>{item.hint}</Text> : null}
            </Pressable>
          );
        })}
      </View>
    );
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
              <View style={s.sidebarNav}>{menu()}</View>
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
                {route === 'home' ? (
                  <View testID="screen-home">
                    <Text style={s.title}>Başlangıç</Text>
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
                      onAuthenticated={result => {
                        sessionRef.current = result;
                        setSession(result);
                        setSelectedStore(null);
                        dispatchBasket({type: 'reset'});
                        setSessionNotice('');
                      }}
                      onLocalLogout={() => {
                        sessionRef.current = null;
                        setSession(null);
                        setSelectedStore(null);
                        dispatchBasket({type: 'reset'});
                        setSessionNotice('');
                      }}
                      onSelect={store => {
                        setSelectedStore(store);
                        dispatchBasket({type: 'reset'});
                      }}
                    />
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
                    <Text style={s.sectionTitle}>Kurulum durumu</Text>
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
                ) : route === 'operations' ? (
                  <View testID="screen-operations">
                    <Text style={s.title}>Kasa</Text>
                    <Text style={s.subtitle}>
                      Barkod doğrula, ürün kimliklerini sepete al. Fiyatlı satış ve tahsilat
                      yalnızca onaylı sunucu ve cihaz sözleşmeleriyle açılacak.
                    </Text>
                    <View testID="cashier-workspace" style={s.cashierWorkspace}>
                      <CashierOverview
                        palette={palette}
                        lines={basket.lines}
                        tablet={tablet}
                        scoped={describeCashierScope(session, selectedStore).status === 'STORE_SELECTED'}
                      />
                      <View style={s.cashierCatalog}>
                    {session && selectedStore ? (
                      <Pressable
                        testID="basket-undo-last"
                        accessibilityRole="button"
                        accessibilityLabel="Son ürün veya adet değişikliğini geri al"
                        accessibilityHint="Liste temizleme, terminal değişikliği ve sunucudan geri yükleme geri alınamaz"
                        accessibilityState={{disabled: basket.previous === null}}
                        disabled={basket.previous === null}
                        onPress={() => dispatchBasket({type: 'undo'})}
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
                      onAdd={item => dispatchBasket({type: 'add', item})}
                      onBatchAdd={items => dispatchBasket({type: 'batch-add', items})}
                      onQuantity={(barcode, quantity) =>
                        dispatchBasket({type: 'quantity', barcode, quantity})}
                      onClear={() => dispatchBasket({type: 'clear'})}
                      onReplace={items => dispatchBasket({type: 'restore', lines: items})}
                    />
                      </View>
                    </View>
                    <Text style={s.sectionTitle}>Diğer planlanan işlemler</Text>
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
                ) : route === 'price-lookup' ? (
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
                    <Text style={s.title}>Ayarlar</Text>
                    <Text style={s.subtitle}>
                      Mevcut sürümün teknik durumu. Üretim veya ödeme yapılandırması içermez.
                    </Text>
                    <Text style={s.sectionTitle}>Sistem bilgisi</Text>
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
                    <View style={s.card}>
                      <Text style={s.cardTitle}>Cihaz yetenekleri</Text>
                      <Text style={s.cardDetail}>
                        Yazıcı, barkod ve banka SDK köprüleri bağlı değil; sertifikalı cihaz testi yapılmadı.
                      </Text>
                    </View>
                  </View>
                )}
                <Text style={s.footer}>
                  Bu önizleme satış, tahsilat, iade, mali fiş veya mutabakat başlatmaz.
                  Finansal durumları simüle etmez.
                </Text>
              </View>
            </ScrollView>
            {!tablet ? menu() : null}
          </View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
