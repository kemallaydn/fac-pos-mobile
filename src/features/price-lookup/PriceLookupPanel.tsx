import {useLookupTimingSummary} from '../catalog/useLookupTimingSummary';
import {useBarcodeEntryMode} from '../terminal/useBarcodeEntryMode';
import BarcodeInputModeControl from '../terminal/BarcodeInputModeControl';
import {useForegroundReadGate} from '../terminal/useForegroundReadGate';
import React, {useEffect, useReducer, useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import PosNotice from '../../design-system/components/PosNotice';
import InternalProductSearchDialog from '../catalog/InternalProductSearchDialog';
import {captureLookupClockMs, getLookupDurationMs} from '../catalog/catalogLookupDurationModel';
import ReadOnlyIdentityNetworkNotice from '../network/ReadOnlyIdentityNetworkNotice';
import {
  shouldOfferIdentityReadRetry, scopedIdentityRetryVisible,
  type IdentityReadRetryScope,
} from '../network/readOnlyIdentityRetryModel';
import {
  createPosApiClient, PosApiFailure,
  type CatalogIdentityItem, type EligiblePosTerminal,
} from '../../infrastructure/http/PosApiClient';
import {
  sessionHasValidScope,
  type PosSessionSnapshot, type PosStoreSelection,
} from '../session/posSessionModel';
import {resolveVerifiedTerminalStore} from '../terminal/terminalScopeModel';
import {createEligibleTerminalLoader} from '../terminal/eligibleTerminalUseCase';
import {useEligibleTerminalState} from '../terminal/useEligibleTerminalState';
import {useTerminalScopedNotice} from '../terminal/useTerminalScopedNotice';
import {useTerminalSelectionEpoch} from '../terminal/useTerminalSelectionEpoch';
import {useBarcodeReadIntent} from '../terminal/useBarcodeReadIntent';
import {describeEligibleTerminalListFailure} from '../terminal/terminalListErrorModel';
import EligibleTerminalChoices from '../terminal/EligibleTerminalChoices';
import {
  decidePriceLookup, focusAuthorizedPriceLookupBarcode, isPriceLookupBarcode,
} from './priceLookupModel';

type Props = Readonly<{
  palette: PosPalette;
  baseUrl: string;
  session: PosSessionSnapshot | null;
  selectedStore: PosStoreSelection | null;
}>;

type TerminalScope = Readonly<{
  session: PosSessionSnapshot;
  merchantId: string;
  storeId: string;
  baseUrl: string;
}>;

type FoundIdentity = TerminalScope & Readonly<{
  terminalId: string;
  barcode: string;
  item: CatalogIdentityItem;
}>;

function stylesFor(p: PosPalette) {
  return StyleSheet.create({
    card: {backgroundColor: p.surface, borderColor: p.border,
      borderWidth: 1, borderRadius: 16, padding: space.lg, gap: space.md},
    heading: {color: p.ink, fontSize: 23, fontWeight: '800'},
    intro: {color: p.muted, fontSize: 14, lineHeight: 22},
    label: {color: p.ink, fontWeight: '700', fontSize: 15},
    input: {minHeight: layoutTokens.minTouchTarget, color: p.ink,
      backgroundColor: p.canvas, borderRadius: 10, borderColor: p.border,
      borderWidth: 1, paddingHorizontal: space.md, fontSize: 16},
    action: {minHeight: layoutTokens.minTouchTarget, borderRadius: 10,
      backgroundColor: p.accent, justifyContent: 'center',
      alignItems: 'center', padding: space.md},
    actionText: {color: p.canvas, fontWeight: '800', fontSize: 15},
    secondary: {backgroundColor: p.surfaceAlt, borderColor: p.border,
      borderWidth: 1},
    secondaryText: {color: p.ink},
    disabled: {opacity: 0.45},
    warning: {color: p.caution, backgroundColor: p.cautionSoft,
      borderRadius: 10, padding: space.md, lineHeight: 22},
    found: {borderWidth: 1, borderRadius: 12, borderColor: p.border,
      backgroundColor: p.surfaceAlt, padding: space.lg, gap: space.sm},
    foundTitle: {color: p.ink, fontWeight: '800', fontSize: 18},
    foundMeta: {color: p.muted, fontSize: 14},
  });
}

function describeFailure(error: unknown): string {
  if (error instanceof PosApiFailure) {
    if (error.kind === 'UNAUTHORIZED') return 'Oturum geçersiz. Tekrar giriş yap.';
    if (error.kind === 'FORBIDDEN') return 'Mağaza veya terminal yetkisi doğrulanamadı.';
    if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE') {
      return 'Sunucuya erişilemiyor. Ürün ve fiyat doğrulanmadı.';
    }
    if (error.kind === 'CONFIGURATION') return 'HTTPS adresi, terminal veya barkod geçersiz.';
  }
  return 'Ürün doğrulanamadı. Fiyat gösterilemiyor.';
}

/**
 * Separate legacy PriceLookup presentation, read-only identity ONLY.
 * No item add, quote, payment, fiscal issuance or device SDK.
 */
export default function PriceLookupPanel({
  palette, baseUrl, session, selectedStore,
}: Props) {
  const s = stylesFor(palette);
  const store = resolveVerifiedTerminalStore(session, selectedStore);
  const {
    scope: terminalViewScope,
    isCurrent: inTerminalEpoch, isListCurrent: currentTerminalList,
    terminals: visibleTerminals,
    hasLoaded: scopeMatches, clear: clearTerminalCandidates,
    accept: acceptTerminalCandidates, canSelect: canSelectTerminal,
  } = useEligibleTerminalState({
    session, baseUrl,
    merchantId: store?.merchantId ?? null,
    storeId: store?.storeId ?? null,
  });
  const [terminalId, setTerminalId] = useState('');
  const {
    isCurrent: inCurrentTerminalSelection,
    isInputCurrent: inCurrentTerminalInput,
    invalidate: invalidateTerminalSelection,
  } = useTerminalSelectionEpoch(terminalViewScope, terminalId, inTerminalEpoch);
  const [barcode, setBarcode] = useState('');
  const barcodeIntent = useBarcodeReadIntent(barcode);
  const [found, setFound] = useState<FoundIdentity | null>(null);
  const [lookupDuration, setLookupDuration] = useState<Readonly<{
    version: number; milliseconds: number;
  }> | null>(null);
  const [supportCode, setSupportCode] = useState<Readonly<{
    version: number; requestId: string; kind: 'terminals' | 'lookup';
  }> | null>(null);
  const {notice, setNotice} = useTerminalScopedNotice(terminalViewScope, inTerminalEpoch);
  const [retryScope, setRetryScope] = useState<IdentityReadRetryScope | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadingTerminals, setLoadingTerminals] = useState(false);
  const barcodeInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const requestVersion = useRef(0);
  const renderedRequest = requestVersion.current;
  // Even a synchronously settled repeated result must publish fresh handlers.
  const [, publishLookup] = useReducer((revision: number) => revision + 1, 0);
  const activeLookup = useRef<number | null>(null);
  const terminalLoader = useRef(createEligibleTerminalLoader());
  const timingSummary=useLookupTimingSummary(terminalViewScope,terminalId);
  const {current:inForeground,active:foreground}=useForegroundReadGate(()=>{
    timingSummary.clear();requestVersion.current++;terminalLoader.current.invalidate();activeLookup.current=null;
    barcodeIntent.invalidate('');setBarcode('');setFound(null);setBusy(false);setLoadingTerminals(false);
    setLookupDuration(null);setSupportCode(null);setRetryScope(null);setNotice('');
  });
  const currentContext = useRef({session, store, baseUrl});
  currentContext.current = {session, store, baseUrl};

  // Selection labels/reference changes are not scope changes. New session,
  // base URL or merchant/store IDs must still revoke pending requests and UI.
  // Old async requests cannot populate a new store/session or a remounted UI.
  useEffect(() => {
    // Capture the ref object for cleanup; its mutable counter must be
    // incremented at unmount, never restored from an obsolete snapshot.
    const versionRef = requestVersion;
    const loader = terminalLoader.current;
    loader.invalidate();
    versionRef.current++;
    activeLookup.current = null;
    clearTerminalCandidates();
    setTerminalId('');
    setBarcode('');
    setFound(null);
    setLookupDuration(null);
    setSupportCode(null);
    setNotice('');
    setRetryScope(null);
    setBusy(false);
    setLoadingTerminals(false);
    return () => {versionRef.current++; loader.invalidate();};
  }, [session, selectedStore?.merchantId, selectedStore?.storeId, baseUrl, clearTerminalCandidates, setNotice]);

  function isCurrent(
    version: number, requestedSession: PosSessionSnapshot, requestedStore: PosStoreSelection,
  ): boolean {
    const current = currentContext.current;
    return inForeground() && inTerminalEpoch() && version === requestVersion.current &&
      current.session === requestedSession &&
      current.baseUrl === baseUrl &&
      current.store?.merchantId === requestedStore.merchantId &&
      current.store?.storeId === requestedStore.storeId &&
      sessionHasValidScope(requestedSession);
  }

  // Candidate membership is accepted by the shared, epoch-bound store.
  // Expired or foreign sessions still fail the authoritative store gate.
  const selectedTerminal = visibleTerminals.find(t => t.id === terminalId);
  const shown = foreground && found && scopeMatches && found.session === session &&
    found.merchantId === store?.merchantId &&
    found.storeId === store?.storeId && found.baseUrl === baseUrl &&
    found.terminalId === terminalId && found.barcode === barcode &&
    sessionHasValidScope(session)
      ? found.item : null;
  const showNetworkRetry = foreground && scopedIdentityRetryVisible({
    retryScope, session, store, baseUrl, terminalId, barcode,
  });
  const canLookup = foreground && !!selectedTerminal && !!session && !!store &&
    inTerminalEpoch() && canSelectTerminal(selectedTerminal) &&
    sessionHasValidScope(session) && isPriceLookupBarcode(barcode) && !busy && !loadingTerminals &&
    activeLookup.current === null;
  const visibleLookupDuration = canLookup && lookupDuration?.version === renderedRequest
    ? lookupDuration.milliseconds : null;
  const visibleSupportCode = foreground && supportCode?.version === renderedRequest &&
    !!session && !!store && inTerminalEpoch() && sessionHasValidScope(session) &&
    !busy && !loadingTerminals &&
    (supportCode.kind === 'terminals' || canLookup)
    ? supportCode.requestId : null;
  // Focus recovery is independent of a populated barcode; never use it as
  // scanner/financial authority. The terminal must be server-eligible.
  const canRefocus = foreground && scopeMatches && !!selectedTerminal &&
    sessionHasValidScope(session) && inTerminalEpoch() &&
    canSelectTerminal(selectedTerminal) && !busy &&
    !loadingTerminals && activeLookup.current === null;

  const entryMode=useBarcodeEntryMode({scope:terminalViewScope,terminalId,enabled:canRefocus,
    isAuthorized:()=>inForeground()&&inTerminalEpoch()&&inCurrentTerminalSelection()&&currentTerminalList()&&activeLookup.current===null&&!terminalLoader.current.isLoading(),
    inputRef:barcodeInputRef,onChanged:()=>barcodeIntent.invalidate(barcode)});
  async function loadTerminals() {
    if (!inForeground() || !session || !store || !sessionHasValidScope(session) ||
        !inTerminalEpoch() || !inCurrentTerminalSelection() ||
        loadingTerminals || busy ||
        terminalLoader.current.isLoading()) return;
    const version = ++requestVersion.current;
    timingSummary.clear();invalidateTerminalSelection();
    barcodeIntent.invalidate('');
    activeLookup.current = null;
    clearTerminalCandidates();
    setTerminalId('');
    setBarcode('');
    setFound(null);
    setLookupDuration(null);
    setSupportCode(null);
    setNotice('');
    setRetryScope(null);
    setLoadingTerminals(true);
    try {
      const response = await terminalLoader.current.load({
        session, selectedStore: store,
        isCurrent: () => isCurrent(version, session, store),
        read: query => createPosApiClient({
          baseUrl: baseUrl.trim(), timeoutMs: 8000,
        }).eligibleTerminals(query),
      });
      if (response.kind !== 'LOADED' || !isCurrent(version, session, store)) return;
      if (!acceptTerminalCandidates(response.terminals)) return;
      if (response.terminals.length === 0) {
        setNotice('Bu mağazada sorgu için yetkili terminal bulunamadı.');
      }
    } catch (error) {
      if (isCurrent(version, session, store)) {
        setNotice(describeEligibleTerminalListFailure(error));
        if (error instanceof PosApiFailure && error.diagnosticRequestId) {
          setSupportCode({version, requestId: error.diagnosticRequestId, kind: 'terminals'});
        }
      }
    } finally {
      if (isCurrent(version, session, store)) setLoadingTerminals(false);
    }
  }

  function chooseTerminal(selected: EligiblePosTerminal) {
    if (!inForeground() || !session || !store || !scopeMatches ||
        !sessionHasValidScope(session) || !inCurrentTerminalSelection() ||
        !canSelectTerminal(selected) ||
        terminalLoader.current.isLoading()) return;
    timingSummary.clear();invalidateTerminalSelection(true);
    barcodeIntent.invalidate('');
    requestVersion.current++;
    activeLookup.current = null;
    setTerminalId(selected.id);
    setBarcode('');
    setFound(null);
    setLookupDuration(null);
    setSupportCode(null);
    setBusy(false);
    setNotice('');
    setRetryScope(null);
  }

  function editBarcode(value: string) {
    // Accept scanner input in the same React batch as a valid selection,
    // but never let a retained old list callback edit a refreshed scope.
    if (!entryMode.current() || !inForeground() || !sessionHasValidScope(session) || !inTerminalEpoch() ||
        !inCurrentTerminalInput() || !currentTerminalList() ||
        !barcodeIntent.acceptInput(value)) return;
    requestVersion.current++;
    activeLookup.current = null;
    setBarcode(value);
    setFound(null);
    setLookupDuration(null);
    setSupportCode(null);
    setBusy(false);
    setNotice('');
    setRetryScope(null);
  }

  function startNextBarcode() {
    if (!entryMode.current() || !inForeground() || !canRefocus || !barcode || !sessionHasValidScope(session) ||
        !selectedTerminal || !canSelectTerminal(selectedTerminal) ||
        !currentTerminalList() || !inCurrentTerminalSelection() ||
        !barcodeIntent.canSubmit() || activeLookup.current !== null ||
        requestVersion.current !== renderedRequest) return;
    editBarcode('');
    focusAuthorizedPriceLookupBarcode(true, barcodeInputRef.current);
  }

  async function lookup() {
    // Repeated Enter events can invoke the same stale render callback before
    // React paints the busy state. The live ref, not a captured boolean, is
    // the authoritative in-flight duplicate-request guard.
    if (!entryMode.current() || !inForeground() || !session || !store || !selectedTerminal || !canLookup ||
        !barcodeIntent.canSubmit() ||
        !inTerminalEpoch() || !inCurrentTerminalSelection() ||
        !canSelectTerminal(selectedTerminal) ||
        activeLookup.current !== null || busy || loadingTerminals ||
        requestVersion.current !== renderedRequest ||
        !sessionHasValidScope(session)) return;
    const requestedBarcode = barcode;
    const requestedTerminal = selectedTerminal.id;
    const version = ++requestVersion.current;
    activeLookup.current = version;
    publishLookup();
    setBusy(true);
    setFound(null);
    setLookupDuration(null);
    setSupportCode(null);
    setNotice('');
    setRetryScope(null);
    const startedAt = captureLookupClockMs();
    const recordDuration = (successful=false) => {
      const milliseconds = getLookupDurationMs(startedAt, captureLookupClockMs());
      if(successful)timingSummary.record(milliseconds);
      setLookupDuration(milliseconds === null ? null : {version, milliseconds});
    };
    try {
      const response = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).lookupCatalog({
        accessToken: session.accessToken, merchantId: store.merchantId,
        storeId: store.storeId, terminalId: requestedTerminal,
        barcode: requestedBarcode,
      });
      if (!isCurrent(version, session, store)) return;
      recordDuration(true);
      const outcome = decidePriceLookup(response, requestedBarcode);
      if (outcome.kind === 'FOUND') {
        setFound({
          session, merchantId: store.merchantId, storeId: store.storeId,
          baseUrl, terminalId: requestedTerminal,
          barcode: requestedBarcode, item: outcome.item,
        });
      }
      setNotice(outcome.message);
    } catch (error) {
      if (isCurrent(version, session, store)) {
        setNotice(describeFailure(error));
        if (error instanceof PosApiFailure && error.diagnosticRequestId) {
          setSupportCode({version, requestId: error.diagnosticRequestId, kind: 'lookup'});
        }
        if (shouldOfferIdentityReadRetry(error)) recordDuration();
        setRetryScope(shouldOfferIdentityReadRetry(error) ? {
          session, merchantId: store.merchantId, storeId: store.storeId,
          baseUrl, terminalId: requestedTerminal, barcode: requestedBarcode,
        } : null);
      }
    } finally {
      if (activeLookup.current === version) activeLookup.current = null;
      if (isCurrent(version, session, store)) setBusy(false);
    }
  }

  return (
    <View testID="price-lookup-panel" style={s.card}>
      <Text style={s.heading} accessibilityRole="header" testID="price-lookup-heading">Fiyat Gör</Text>
      <Text style={s.intro}>
        Barkoddan ürün kimliğini sorgula. Fiyat gösterimi için doğrulanmış
        mağaza fiyat sözleşmesi ve terminal onayı bekleniyor.
      </Text>
      {!session || !store ? (
        <Text testID="price-lookup-locked" style={s.warning}>
          Başlangıç ekranında oturum açıp yetkili mağazanı seç.
        </Text>
      ) : (
        <>
          <Text testID="price-lookup-store" style={s.label}>
            {store.merchantName + ' / ' + store.storeName}
          </Text>
          <Pressable testID="price-lookup-load-terminals"
            accessibilityRole="button"
            accessibilityLabel="Sorgu için yetkili terminalleri getir"
            disabled={!foreground || busy || loadingTerminals}
            accessibilityState={{disabled: !foreground || busy || loadingTerminals}}
            onPress={() => {void loadTerminals();}}
            style={[s.action, (busy || loadingTerminals) && s.disabled]}>
            <Text style={s.actionText}>
              {loadingTerminals ? 'Terminaller yükleniyor…' : 'Yetkili terminalleri getir'}
            </Text>
          </Pressable>
          {visibleTerminals.length > 0 ? (
            <EligibleTerminalChoices
              variant="price-lookup"
              palette={palette}
              containerTestID="price-lookup-terminals"
              choiceTestIDPrefix="price-lookup-terminal-"
              terminals={visibleTerminals}
              selectedTerminalId={terminalId}
              onSelect={chooseTerminal}
            />
          ) : null}
          <Text style={s.label}>Ürün barkodu</Text>
          <BarcodeInputModeControl palette={palette} mode={entryMode.mode} enabled={canRefocus}
            onToggle={entryMode.toggle} testID="price-lookup-barcode-entry-mode"/>
          <TextInput testID="price-lookup-barcode"
            ref={barcodeInputRef}
            accessibilityLabel="Fiyat Gör ürün barkodu"
            value={scopeMatches ? barcode : ''}
            onChangeText={editBarcode}
            editable={foreground && !!selectedTerminal && !busy}
            showSoftInputOnFocus={entryMode.mode==='MANUAL'}
            maxLength={64}
            autoCapitalize="none" autoCorrect={false}
            submitBehavior="submit" returnKeyType="done"
            onSubmitEditing={() => {void lookup();}}
            placeholder="Barkodu elle gir veya Enter ile okut"
            placeholderTextColor={palette.muted}
            style={s.input}/>
          <Pressable testID="price-lookup-barcode-refocus"
            accessibilityRole="button"
            accessibilityLabel="Barkod alanına odaklan"
            accessibilityHint="Yalnız seçilmiş yetkili terminalde barkod alanına döner; ürün sorgulamaz veya ödeme başlatmaz"
            accessibilityState={{disabled: !canRefocus}}
            disabled={!canRefocus}
            onPress={() => {
              focusAuthorizedPriceLookupBarcode(
                inForeground() && sessionHasValidScope(session) && inTerminalEpoch() &&
                  inCurrentTerminalSelection() && canRefocus &&
                  !!selectedTerminal && canSelectTerminal(selectedTerminal),
                barcodeInputRef.current);
            }}
            style={[s.action, s.secondary, !canRefocus && s.disabled]}>
            <Text style={[s.actionText, s.secondaryText]}>
              Barkod alanına odaklan
            </Text>
          </Pressable>
          <Pressable testID="price-lookup-search"
            accessibilityRole="button"
            accessibilityLabel="Ürün kimliğini sorgula"
            accessibilityState={{disabled: !canLookup}}
            disabled={!canLookup}
            onPress={() => {void lookup();}}
            style={[s.action, !canLookup && s.disabled]}>
            <Text style={s.actionText}>
              {busy ? 'Sorgulanıyor…' : 'Ürün kimliğini sorgula'}
            </Text>
          </Pressable>
          {notice ? (
            <Text testID="price-lookup-notice"
              accessibilityLiveRegion="polite" style={s.warning}>{notice}</Text>
          ) : null}
          {visibleSupportCode ? (
            <Text testID="price-lookup-support-code" selectable
              accessibilityLiveRegion="polite" style={s.intro}>
              {'Destek istek kodu: ' + visibleSupportCode}
            </Text>
          ) : null}
          {visibleLookupDuration !== null ? (
            <Text testID="price-lookup-duration" style={s.intro}
              accessibilityRole="text"
              accessibilityLabel={'Son sunucu ürün sorgusu yaklaşık ' +
                visibleLookupDuration + ' milisaniye. Okuyucu süresi dahil değil.'}>
              {'Son sunucu ürün sorgusu yaklaşık ' + visibleLookupDuration +
                ' ms. Okuyucu süresi dahil değil.'}
            </Text>
          ) : null}
          {foreground&&scopeMatches&&sessionHasValidScope(session)&&inTerminalEpoch()&&inCurrentTerminalSelection()&&timingSummary.summary?<Text testID="price-lookup-summary" style={s.intro} accessibilityRole="text">
            {'Yerel başarılı sunucu sorguları ('+timingSummary.summary.count+'): p50 '+timingSummary.summary.p50+' ms · p95 '+timingSummary.summary.p95+' ms. Okuyucu süresi dahil değil.'}
          </Text>:null}
          {showNetworkRetry ? (
            <ReadOnlyIdentityNetworkNotice
              palette={palette} testIDPrefix="price-lookup"
              enabled={canLookup} onRetry={() => {void lookup();}}/>
          ) : null}
          {shown ? (
            <View testID="price-lookup-found" style={s.found}
              accessible={true} accessibilityRole="text"
              accessibilityLabel={shown.description + ', stok kodu ' +
                shown.stockCode + ', barkod ' + shown.barcode +
                '. Fiyat ve stok doğrulanmadı.'}>
              <Text style={s.foundTitle}>{shown.description}</Text>
              <Text style={s.foundMeta}>{'Stok kodu: ' + shown.stockCode}</Text>
              <Text style={s.foundMeta}>{'Barkod: ' + shown.barcode}</Text>
            </View>
          ) : null}
          {canRefocus && barcode.length > 0 ? (
            <Pressable testID="price-lookup-next-barcode" accessibilityRole="button"
              accessibilityHint="Önceki sonucu temizler ve barkod alanına döner"
              onPress={startNextBarcode} style={[s.action, s.secondary]}>
              <Text style={[s.actionText, s.secondaryText]}>Yeni barkod okut</Text>
            </Pressable>
          ) : null}
          {canRefocus && !barcode && !shown ? (
            <InternalProductSearchDialog palette={palette} baseUrl={baseUrl}
              session={session} store={store} terminalId={terminalId}/>
          ) : null}
        </>
      )}
      <View testID="price-lookup-amount-unavailable">
        <PosNotice
          testID="price-lookup-price-unavailable-notice"
          palette={palette}
          tone="caution"
          title="Fiyat: Kullanılamıyor"
          message="KDV, stok ve güncel fiyat doğrulanmadı. Buradan satış veya tahsilat yapılamaz."
        />
      </View>
    </View>
  );
}
