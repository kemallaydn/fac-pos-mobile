import {useLookupTimingSummary} from './useLookupTimingSummary';
import {useBarcodeEntryMode} from '../terminal/useBarcodeEntryMode';
import BarcodeInputModeControl from '../terminal/BarcodeInputModeControl';
import {useForegroundReadGate} from '../terminal/useForegroundReadGate';
import React, {useEffect, useRef, useState} from 'react';
import type {CashierDraftEvidence} from '../cashier/cashierDraftEvidence';
import IdentityDraftPanel from './IdentityDraftPanel';
import OwnDraftHistoryPanel from './OwnDraftHistoryPanel';
import CatalogBasketLine from './CatalogBasketLine';
import BulkBarcodePanel from './BulkBarcodePanel';
import CatalogBarcodeInput from './CatalogBarcodeInput';
import InternalProductSearchDialog from './InternalProductSearchDialog';
import ReadOnlyIdentityNetworkNotice from '../network/ReadOnlyIdentityNetworkNotice';
import {
  shouldOfferIdentityReadRetry, scopedIdentityRetryVisible,
  type IdentityReadRetryScope,
} from '../network/readOnlyIdentityRetryModel';
import {
  currentCatalogFound, type ScopedCatalogFound,
} from './catalogFoundScopeModel';
import {
  canRequestCatalogBarcodeFocus, shouldFocusCatalogBarcode,
} from './catalogScannerFocusModel';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure,
  type CatalogIdentityItem, type EligiblePosTerminal, type IdentityDraftSnapshot,
} from '../../infrastructure/http/PosApiClient';
import type {CatalogDraftLine} from './catalogDraftModel';
import {
  canAddCatalogItem, catalogDraftItemCount, searchCatalogDraft, sortCatalogDraft,
  type CatalogDraftSort,
} from './catalogDraftModel';
import {
  sessionHasValidScope, type PosSessionSnapshot, type PosStoreSelection,
} from '../session/posSessionModel';
import {resolveVerifiedTerminalStore} from '../terminal/terminalScopeModel';
import {createEligibleTerminalLoader} from '../terminal/eligibleTerminalUseCase';
import {useEligibleTerminalState} from '../terminal/useEligibleTerminalState';
import {useTerminalScopedNotice} from '../terminal/useTerminalScopedNotice';
import {useTerminalSelectionEpoch} from '../terminal/useTerminalSelectionEpoch';
import {useBarcodeReadIntent} from '../terminal/useBarcodeReadIntent';
import {getLookupDurationMs, captureLookupClockMs} from './catalogLookupDurationModel';
import {describeEligibleTerminalListFailure} from '../terminal/terminalListErrorModel';
import EligibleTerminalChoices from '../terminal/EligibleTerminalChoices';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BARCODE = /^[A-Za-z0-9._-]{1,64}$/;

type Props = Readonly<{
  palette: PosPalette;
  baseUrl: string;
  session: PosSessionSnapshot | null;
  selectedStore: PosStoreSelection | null;
  lines: readonly CatalogDraftLine[];
  onAdd(item: CatalogIdentityItem): void;
  onBatchAdd(items: readonly CatalogIdentityItem[]): void;
  onQuantity(barcode: string, quantity: number): void;
  onClear(): void;
  onReplace(items: CatalogDraftLine[]): void;
  onDraftEvidence?(value:CashierDraftEvidence|null):void;
}>;

function stylesFor(p: PosPalette) {
  return StyleSheet.create({
    card: {
      backgroundColor: p.surface, borderColor: p.border, borderWidth: 1,
      borderRadius: 16, padding: space.lg, marginTop: space.md,
    },
    title: {fontSize: 18, fontWeight: '800', color: p.ink},
    label: {color: p.ink, fontWeight: '700', marginTop: space.lg, marginBottom: space.sm},
    hint: {color: p.muted, fontSize: 14, lineHeight: 21, marginTop: space.sm},
    input: {
      minHeight: layoutTokens.minTouchTarget, backgroundColor: p.canvas,
      borderRadius: 10, borderWidth: 1, borderColor: p.border,
      paddingHorizontal: space.md, color: p.ink, fontSize: 16,
    },
    action: {
      minHeight: layoutTokens.minTouchTarget, justifyContent: 'center',
      alignItems: 'center', borderRadius: 10, backgroundColor: p.accent,
      marginTop: space.md, paddingHorizontal: space.md,
    },
    actionText: {color: p.canvas, fontWeight: '800', fontSize: 15},
    secondary: {backgroundColor: p.surfaceAlt, borderWidth: 1, borderColor: p.border},
    secondaryText: {color: p.ink},
    disabled: {opacity: 0.45},
    row: {flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap'},
    qtyButton: {
      minHeight: layoutTokens.minTouchTarget, minWidth: layoutTokens.minTouchTarget,
      justifyContent: 'center', alignItems: 'center', backgroundColor: p.surfaceAlt,
      borderRadius: 10, borderWidth: 1, borderColor: p.border,
    },
    lineTitle: {color: p.ink, fontSize: 16, fontWeight: '700'},
    warning: {
      color: p.caution, backgroundColor: p.cautionSoft,
      borderRadius: 8, padding: space.md, marginTop: space.md, lineHeight: 22,
    },
  });
}

function describeLookupError(error: unknown): string {
  if (error instanceof PosApiFailure) {
    if (error.kind === 'FORBIDDEN') {
      return 'Mağaza veya terminal yetkisi doğrulanamadı. Önce yetkili terminali etkinleştir.';
    }
    if (error.kind === 'UNAUTHORIZED') return 'Oturum geçersiz. Tekrar giriş yap.';
    if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE') {
      return 'Sunucuya ulaşılamadı; ürün doğrulanmadı.';
    }
    if (error.kind === 'CONFIGURATION') return 'Barkod, terminal veya HTTPS adresi geçersiz.';
  }
  return 'Ürün sorgusu doğrulanamadı. Ürün sepete eklenmedi.';
}

/**
 * A scanner acting as a keyboard can populate barcode input. No native scanner,
 * fiscal receipt or price quote integration is claimed by this panel.
 */
export default function CatalogPanel({
  palette, baseUrl, session, selectedStore, lines, onAdd, onBatchAdd,
  onQuantity, onClear, onReplace,onDraftEvidence,
}: Props) {
  const draftEvidenceCallback=useRef(onDraftEvidence);draftEvidenceCallback.current=onDraftEvidence;
  const draftEvidenceRef=useRef<CashierDraftEvidence|null>(null);
  const [terminalId, setTerminalId] = useState('');
  const [loadedHistoryDraft, setLoadedHistoryDraft] = useState<IdentityDraftSnapshot | null>(null);
  const [deletedSavedDraftId, setDeletedSavedDraftId] = useState<string | null>(null);
  const [loadingTerminals, setLoadingTerminals] = useState(false);
  const [barcode, setBarcode] = useState('');
  const barcodeIntent = useBarcodeReadIntent(barcode);
  // Each actual filter edit retires row callbacks, even A → B → A in
  // one React batch. The ref advances synchronously before native presses.
  const [basketSearchState, setBasketSearchState] = useState({text: '', revision: 0});
  const basketSearchRef = useRef(basketSearchState);
  const basketSearch = basketSearchState.text;
  function setBasketSearch(text: string) {
    if (basketSearchRef.current.text === text) return;
    const next = {text, revision: basketSearchRef.current.revision + 1};
    basketSearchRef.current = next;
    setBasketSearchState(next);
  }
  const [basketSort, setBasketSort] = useState<CatalogDraftSort>('entered');
  const [found, setFound] = useState<ScopedCatalogFound | null>(null);
  // A stale rendered add action must not consume a newer FOUND identity.
  const latestFoundRef = useRef<ScopedCatalogFound | null>(null);
  const consumedFoundRef = useRef<ScopedCatalogFound | null>(null);
  const [retryScope, setRetryScope] = useState<IdentityReadRetryScope | null>(null);
  // A duration belongs to exactly one verified terminal + barcode read intent;
  // never reuse across operator, server, store or A -> B -> A epochs.
  const [lookupDuration, setLookupDuration] = useState<Readonly<{
    terminalScope: object; terminalId: string; barcode: string;
    milliseconds: number;
  }> | null>(null);
  const [supportCode, setSupportCode] = useState<Readonly<{
    version: number; terminalScope: object; requestId: string;
    kind: 'terminals' | 'lookup';
  }> | null>(null);
  const [busy, setBusy] = useState(false);
  const [quickScan, setQuickScan] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  // A clear confirmation is a unique intent, not just a basket fingerprint.
  const [clearIntent, setClearIntent] = useState<{fingerprint: string} | null>(null);
  const clearIntentRef = useRef<{fingerprint: string} | null>(null);
  const requestVersion = useRef(0);
  const activeLookup = useRef<number | null>(null);
  const terminalLoader = useRef(createEligibleTerminalLoader());
  const barcodeInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const linesRef = useRef(lines);
  linesRef.current = lines;
  // Retire first-press callbacks too, including an identical basket A-B-A.
  const clearActionEpoch = useRef({lines, generation: 0});
  if (clearActionEpoch.current.lines !== lines) {
    clearActionEpoch.current = {lines, generation: clearActionEpoch.current.generation + 1};
  }
  const clearRenderGeneration = clearActionEpoch.current.generation;
  const isCurrentClearAction = () =>
    clearRenderGeneration === clearActionEpoch.current.generation;
  // Never trust locally editable store names or IDs as catalog authorization.
  // The view derives the selected scope from the current server-returned context.
  const verifiedStore = resolveVerifiedTerminalStore(session, selectedStore);
  const {
    scope: terminalViewScope, isCurrent: inTerminalEpoch,
    terminals: visibleTerminals, hasLoaded: terminalListLoaded,
    clear: clearTerminalCandidates, accept: acceptTerminalCandidates,
    canSelect: canSelectTerminal,
  } = useEligibleTerminalState({
    session, baseUrl,
    merchantId: verifiedStore?.merchantId ?? null,
    storeId: verifiedStore?.storeId ?? null,
  });
  // Remount row editors when the authenticated terminal-list scope changes.
  // Old uncommitted keypad drafts must not survive a store/session A-B-A.
  const basketEditorEpoch = useRef({scope: terminalViewScope, serial: 0});
  if (basketEditorEpoch.current.scope !== terminalViewScope) {
    basketEditorEpoch.current = {scope: terminalViewScope, serial: basketEditorEpoch.current.serial + 1};
  }
  const {notice, setNotice} = useTerminalScopedNotice(terminalViewScope, inTerminalEpoch);
  const {
    isCurrent: inCurrentTerminalSelection,
    isInputCurrent: inCurrentTerminalInput,
    invalidate: invalidateTerminalSelection,
  } = useTerminalSelectionEpoch(terminalViewScope, terminalId, inTerminalEpoch);
  const timingSummary=useLookupTimingSummary(terminalViewScope,terminalId);
  const {current:inForeground,active:foreground}=useForegroundReadGate(()=>{
    timingSummary.clear();requestVersion.current++;terminalLoader.current.invalidate();activeLookup.current=null;
    barcodeIntent.invalidate('');setBarcode('');setFound(null);latestFoundRef.current=null;
    setBusy(false);setLoadingTerminals(false);setRetryScope(null);setSupportCode(null);
    setLookupDuration(null);setNotice('');clearIntentRef.current=null;setClearIntent(null);setConfirmClear(false);
    const status:CashierDraftEvidence|null=draftEvidenceRef.current?.kind==='CHECKING'?{kind:'UNVERIFIED'}:null;
    draftEvidenceRef.current=status;draftEvidenceCallback.current?.(status);
  });
  const hasVerifiedStore = verifiedStore !== null;
  const currentScope = useRef({session, baseUrl, terminalId,
    merchantId: verifiedStore?.merchantId, storeId: verifiedStore?.storeId});
  currentScope.current = {session, baseUrl, terminalId,
    merchantId: verifiedStore?.merchantId, storeId: verifiedStore?.storeId};
  latestFoundRef.current = found;
  const s = stylesFor(palette);

  useEffect(() => {
    const requestRef = requestVersion;
    const loader = terminalLoader.current;
    return () => {
      requestRef.current++;
      loader.invalidate();
    };
  }, []);

  // Hardware keyboard-wedge scanners need a focused input to send keystrokes.
  // Focus only for an authenticated operator with an explicitly selected,
  // server-returned terminal. Never auto-focus a locked/foreign store.
  useEffect(() => {
    if (inForeground() && shouldFocusCatalogBarcode({
      quickScan,
      validScope: sessionHasValidScope(session),
      storeVerified: hasVerifiedStore,
      terminalId,
      eligibleTerminals: visibleTerminals,
    })) {
      barcodeInputRef.current?.focus();
    }
  }, [foreground,inForeground,quickScan, terminalId, visibleTerminals, terminalViewScope, session,
    selectedStore?.merchantId, selectedStore?.storeId, hasVerifiedStore]);

  // Quantity edits, scans, or restores revoke any previous clear confirmation.
  useEffect(() => {
    clearIntentRef.current = null;
    setClearIntent(null);
    setConfirmClear(false);
  }, [lines]);

  // Scope identity is the server-authorized merchant/store IDs, not a newly
  // allocated UI selection object. A real session/URL/store change still resets.
  // Invalidate outstanding terminal/barcode requests when authentication scope changes.
  useEffect(() => {
    requestVersion.current++;
    terminalLoader.current.invalidate();
    activeLookup.current = null;
    clearIntentRef.current = null;
    setClearIntent(null);
    setConfirmClear(false);
    setTerminalId('');
    // No previous operator/store barcode or basket filter may survive this scope.
    setBarcode('');
    setBasketSearch('');
    setBasketSort('entered');
    // Rapid auto-add is an operator preference, never inherited by a new scope.
    setQuickScan(false);
    setLoadedHistoryDraft(null);
    clearTerminalCandidates();
    setLoadingTerminals(false);
    setFound(null);
    setBusy(false);
    setSupportCode(null);
    setNotice('');
    setRetryScope(null);
    setLookupDuration(null);
    draftEvidenceRef.current=null;draftEvidenceCallback.current?.(null);
  }, [baseUrl, session, selectedStore?.merchantId, selectedStore?.storeId, clearTerminalCandidates, setNotice]);

  // Render-time scope gate: a previously mounted native handler must never
  // clear a newer operator's basket or change a newly selected terminal.
  const inCurrentTerminalScope = (allowInitialInput = false) =>
    inForeground() && inTerminalEpoch() &&
    (allowInitialInput ? inCurrentTerminalInput() : inCurrentTerminalSelection()) &&
    !!session && !!verifiedStore &&
    sessionHasValidScope(session) &&
    currentScope.current.session === session &&
    currentScope.current.baseUrl === baseUrl &&
    currentScope.current.merchantId === verifiedStore.merchantId &&
    currentScope.current.storeId === verifiedStore.storeId;
  const inCurrentChildBasketScope = () => inCurrentTerminalScope() &&
    currentScope.current.terminalId === terminalId &&
    !!terminalId && visibleTerminals.some(t =>
      t.id === terminalId && canSelectTerminal(t));

  async function loadTerminals() {
    if (!session || !verifiedStore || !inCurrentTerminalScope() ||
        loadingTerminals || busy || terminalLoader.current.isLoading()) return;
    // Deliberate terminal-list refresh must not silently drop a nonempty
    // unpriced barcode identity basket. Force explicit two-step local clear
    // (or a separately authorized saved draft) before the terminal changes.
    if (linesRef.current.length > 0) {
      setRetryScope(null);
      setSupportCode(null);
      setNotice('Ürün listesi dolu. Terminal listesini yenilemeden önce taslağı kaydet veya Listeyi temizle işlemini açıkça onayla.');
      return;
    }
    draftEvidenceRef.current=null;draftEvidenceCallback.current?.(null);
    const version = ++requestVersion.current;
    // Retire retained terminal handlers before the next React commit.
    timingSummary.clear();invalidateTerminalSelection();
    barcodeIntent.invalidate('');
    activeLookup.current = null;
    clearTerminalCandidates();
    setTerminalId('');
    setLoadedHistoryDraft(null);
    setFound(null);
    setSupportCode(null);
    setNotice('');
    setRetryScope(null);
    setLookupDuration(null);
    setLoadingTerminals(true);
    onClear();
    const stillCurrent = () => inForeground() && inTerminalEpoch() &&
      version === requestVersion.current &&
      currentScope.current.session === session &&
      currentScope.current.baseUrl === baseUrl &&
      currentScope.current.merchantId === verifiedStore.merchantId &&
      currentScope.current.storeId === verifiedStore.storeId;
    try {
      const result = await terminalLoader.current.load({
        session, selectedStore: verifiedStore,
        isCurrent: stillCurrent,
        read: query => createPosApiClient({
          baseUrl: baseUrl.trim(), timeoutMs: 8000,
        }).eligibleTerminals(query),
      });
      if (result.kind !== 'LOADED' || !stillCurrent()) return;
      if (!acceptTerminalCandidates(result.terminals)) return;
      if (result.terminals.length === 0) {
        setNotice('Bu mağazada güveni doğrulanmış etkin terminal bulunamadı.');
      }
    } catch (error) {
      if (stillCurrent()) {
        setNotice(describeEligibleTerminalListFailure(error));
        if (error instanceof PosApiFailure && error.diagnosticRequestId) {
          setSupportCode({version, terminalScope: terminalViewScope,
            requestId: error.diagnosticRequestId, kind: 'terminals'});
        }
      }
    } finally {
      if (stillCurrent()) setLoadingTerminals(false);
    }
  }

  function chooseTerminal(terminal: EligiblePosTerminal) {
    if (!session || !verifiedStore || !inCurrentTerminalScope() ||
        !canSelectTerminal(terminal) || terminalLoader.current.isLoading()) return;
    if (terminalId !== terminal.id && linesRef.current.length > 0) {
      setRetryScope(null);
      setSupportCode(null);
      setNotice('Ürün listesi dolu. Terminal değiştirmeden önce taslağı kaydet veya Listeyi temizle işlemini açıkça onayla.');
      return;
    }
    draftEvidenceRef.current=null;draftEvidenceCallback.current?.(null);
    timingSummary.clear();invalidateTerminalSelection(true);
    barcodeIntent.invalidate('');
    requestVersion.current++;
    activeLookup.current = null;
    if (terminalId !== terminal.id) onClear();
    setLoadedHistoryDraft(null);
    setTerminalId(terminal.id);
    // A new terminal is a new scan intent. Never carry a previous terminal's
    // barcode into an immediately enabled read-only lookup on this terminal.
    // The initial blank-to-terminal native batch can still supply fresh text.
    setBarcode('');
    setFound(null);
    setBusy(false);
    setSupportCode(null);
    setNotice('');
    setRetryScope(null);
    setLookupDuration(null);
  }

  function editBarcode(value: string) {
    // The first selected-terminal barcode event may share the native batch.
    // Old nonempty-terminal callbacks are never bridged.
    if (!entryMode.current() || !inCurrentTerminalScope(true) || !barcodeIntent.acceptInput(value)) return;
    requestVersion.current++;
    activeLookup.current = null;
    setBarcode(value);
    setLookupDuration(null);
    setFound(null);
    setBusy(false);
    setSupportCode(null);
    setNotice('');
    setRetryScope(null);
  }

  function toggleQuickScan() {
    // Ignore native events retained from a previous authenticated scope.
    if (!inCurrentTerminalScope()) return;
    barcodeIntent.invalidate();
    requestVersion.current++;
    activeLookup.current = null;
    setQuickScan(current => !current);
    setLookupDuration(null);
    setBusy(false);
    setFound(null);
    setSupportCode(null);
    setNotice('');
    setRetryScope(null);
  }

  async function lookup(autoAdd = false) {
    if (!session || !verifiedStore || !sessionHasValidScope(session) ||
        !UUID.test(terminalId) || !visibleTerminals.some(t =>
          t.id === terminalId && canSelectTerminal(t)) ||
        !BARCODE.test(barcode) || !entryMode.current() || !barcodeIntent.canSubmit() ||
        busy || loadingTerminals ||
        activeLookup.current !== null || !inCurrentTerminalScope() ||
        currentScope.current.session !== session ||
        currentScope.current.baseUrl !== baseUrl ||
        currentScope.current.merchantId !== verifiedStore.merchantId ||
        currentScope.current.storeId !== verifiedStore.storeId) return;
    const currentRequest = ++requestVersion.current;
    // Guard delayed replies against a new render before effect cleanup.
    const belongsToCurrentScope = () => {
      const current = currentScope.current;
      return inForeground() && inTerminalEpoch() && currentRequest === requestVersion.current &&
        current.session === session && current.baseUrl === baseUrl &&
        current.merchantId === verifiedStore.merchantId &&
        current.storeId === verifiedStore.storeId;
    };
    activeLookup.current = currentRequest;
    const startedAt = captureLookupClockMs();
    const recordCompletedDuration = (successful=false) => {
      const duration = getLookupDurationMs(startedAt, captureLookupClockMs());
      if(successful)timingSummary.record(duration);
      setLookupDuration(duration === null ? null : {
        terminalScope: terminalViewScope, terminalId, barcode,
        milliseconds: duration,
      });
    };
    setLookupDuration(null);
    setBusy(true);
    setFound(null);
    setSupportCode(null);
    setNotice('');
    setRetryScope(null);
    try {
      const result = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).lookupCatalog({
        accessToken: session.accessToken, merchantId: verifiedStore.merchantId,
        storeId: verifiedStore.storeId, terminalId, barcode,
      });
      if (!belongsToCurrentScope()) return;
      if (!sessionHasValidScope(session)) {
        setNotice('Oturum süresi doldu. Yeniden giriş yap.');
        return;
      }
      recordCompletedDuration(true);
      if (result.status === 'FOUND') {
        if (!result.item || result.item.barcode !== barcode) {
          setNotice('PMS farklı barkod döndürdü. Ürün güvenlik nedeniyle eklenmedi.');
        } else if (autoAdd) {
          if (!canAddCatalogItem(linesRef.current, result.item)) {
            setNotice('Ürün kimliği değişti veya liste sınırına ulaşıldı. Eklenmedi.');
          } else {
            try {
              onAdd(result.item);
              barcodeIntent.invalidate('');
              setFound(null);
              setBarcode('');
              setNotice('Barkod doğrulandı ve ürün listeye eklendi. Ödeme kapalı.');
            } catch {
              setNotice('Ürün listeye eklenemedi.');
            }
          }
        } else {
          setFound({
            item: result.item, session,
            merchantId: verifiedStore.merchantId, storeId: verifiedStore.storeId,
            baseUrl, terminalId, barcode,
          });
          setNotice('Ürün kimliği doğrulandı. Fiyat ve stok henüz doğrulanmadı.');
        }
      } else if (result.status === 'NOT_FOUND') {
        setNotice('Bu barkod için ürün bulunamadı.');
      } else {
        setNotice('PMS ürün durumu belirsiz. Ürün listeye eklenemez.');
      }
    } catch (error) {
      if (belongsToCurrentScope()) {
        if (sessionHasValidScope(session)) recordCompletedDuration();
        setNotice(describeLookupError(error));
        if (error instanceof PosApiFailure && error.diagnosticRequestId) {
          setSupportCode({version: currentRequest, terminalScope: terminalViewScope,
            requestId: error.diagnosticRequestId, kind: 'lookup'});
        }
        setRetryScope(shouldOfferIdentityReadRetry(error) ? {
          session, merchantId: verifiedStore.merchantId,
          storeId: verifiedStore.storeId, baseUrl, terminalId, barcode,
        } : null);
      }
    } finally {
      if (activeLookup.current === currentRequest) activeLookup.current = null;
      if (belongsToCurrentScope()) setBusy(false);
    }
  }

  // The host may retain an old in-memory basket during a scope transition.
  // Never display or edit that identity data without the current trusted store.
  const scopedLines = verifiedStore ? lines : [];
  const visibleLines = sortCatalogDraft(
    searchCatalogDraft(scopedLines, basketSearch), basketSort);
  // Render-time check prevents old A->B->A, terminal and barcode timings
  // from being shown as current even before React effect cleanup.
  const visibleLookupDuration = foreground && sessionHasValidScope(session) &&
    !!verifiedStore && inTerminalEpoch() && terminalListLoaded &&
    lookupDuration?.terminalScope === terminalViewScope &&
    lookupDuration.terminalId === terminalId &&
    lookupDuration.barcode === barcode
      ? lookupDuration.milliseconds : null;
  const showNetworkRetry = foreground && inTerminalEpoch() && scopedIdentityRetryVisible({
    retryScope, session, store: verifiedStore, baseUrl, terminalId, barcode,
  });
  const canLookup = foreground && sessionHasValidScope(session) && !!verifiedStore &&
    UUID.test(terminalId) && visibleTerminals.some(t =>
      t.id === terminalId && canSelectTerminal(t)) &&
    BARCODE.test(barcode) && !busy && !loadingTerminals;
  // The code identifies only the current failed read, never a financial request.
  const visibleSupportCode = foreground && supportCode?.version === requestVersion.current &&
    supportCode.terminalScope === terminalViewScope && inTerminalEpoch() &&
    sessionHasValidScope(session) && !!verifiedStore && !!notice && !busy &&
    !loadingTerminals && (supportCode.kind === 'terminals' || canLookup)
    ? supportCode.requestId : null;
  const canRefocusBarcode = foreground && UUID.test(terminalId) && canRequestCatalogBarcodeFocus({
    validScope: sessionHasValidScope(session),
    storeVerified: hasVerifiedStore,
    terminalId,
    eligibleTerminals: visibleTerminals,
    busy,
    loadingTerminals,
  });
  const entryMode=useBarcodeEntryMode({scope:terminalViewScope,terminalId,enabled:canRefocusBarcode,
    isAuthorized:()=>inCurrentChildBasketScope()&&activeLookup.current===null&&!terminalLoader.current.isLoading(),
    inputRef:barcodeInputRef,onChanged:()=>barcodeIntent.invalidate(barcode)});
  const shownFound = foreground && terminalListLoaded &&
    inTerminalEpoch() ? currentCatalogFound({
      found, session, store: verifiedStore, baseUrl, terminalId, barcode,
    }) : null;

  return (
    <View testID="catalog-panel">
      <View style={s.card}>
        <Text style={s.title}>Barkodla ürün sorgula</Text>
        {!session || !verifiedStore ? (
          <Text style={s.warning} testID="catalog-locked">
            Önce Başlangıç ekranında oturum aç ve yetkili mağazanı seç.
          </Text>
        ) : (
          <>
            <Text testID="catalog-verified-store-label" style={s.hint}>
              {verifiedStore.merchantName + ' / ' + verifiedStore.storeName}
            </Text>
            <Text style={s.hint}>
              Sunucudan mağazana atanmış ve güveni doğrulanmış terminalleri getir.
              Listeden seçim fiziksel cihaz doğrulaması veya ödeme yetkisi değildir.
            </Text>
            <Pressable
              testID="catalog-terminal-load"
              accessibilityRole="button"
              disabled={!foreground || busy || loadingTerminals}
              accessibilityState={{disabled: !foreground || busy || loadingTerminals}}
              onPress={() => {void loadTerminals();}}
              style={[s.action, (busy || loadingTerminals) && s.disabled]}>
              <Text style={s.actionText}>
                {loadingTerminals ? 'Terminaller yükleniyor…' : 'Yetkili terminalleri getir'}
              </Text>
            </Pressable>
            {terminalListLoaded && visibleTerminals.length > 0 ? (
              <EligibleTerminalChoices
                variant="catalog"
                palette={palette}
                containerTestID="catalog-terminal-choices"
                choiceTestIDPrefix="catalog-terminal-choice-"
                terminals={visibleTerminals}
                selectedTerminalId={terminalId}
                onSelect={chooseTerminal}
              />
            ) : null}
            <Pressable
              testID="catalog-quick-scan-toggle"
              accessibilityRole="switch"
              accessibilityLabel="Hızlı barkod okutma"
              accessibilityState={{checked: quickScan}}
              onPress={toggleQuickScan}
              style={[s.action, s.secondary]}>
              <Text style={[s.actionText, s.secondaryText]}>
                {'Hızlı tarama: ' + (quickScan ? 'AÇIK' : 'KAPALI')}
              </Text>
            </Pressable>
            <Text style={s.hint}>
              Hızlı modda barkodu okutunca Enter ile yalnızca doğrulanmış
              ürün kimliği listeye eklenir. Fiyat ve ödeme yoktur.
            </Text>
            <Text style={s.label}>Barkod</Text>
            <BarcodeInputModeControl palette={palette} mode={entryMode.mode} enabled={canRefocusBarcode}
              onToggle={entryMode.toggle} testID="catalog-barcode-entry-mode"/>
            <CatalogBarcodeInput
              ref={barcodeInputRef}
              palette={palette}
              value={barcode}
              showSoftInputOnFocus={entryMode.mode==='MANUAL'}
              onChangeText={editBarcode}
              onSubmit={() => {void lookup(quickScan);}}
            />
            <Pressable
              testID="catalog-barcode-refocus"
              accessibilityRole="button"
              accessibilityLabel="Barkod alanına odaklan"
              accessibilityHint="Yalnız seçilmiş yetkili terminal için barkod alanına döner; ürün sorgusu veya ödeme başlatmaz"
              accessibilityState={{disabled: !canRefocusBarcode}}
              disabled={!canRefocusBarcode}
              onPress={() => {
                // Local focus only; never performs a catalog/provider request.
                if (inCurrentChildBasketScope() && canRefocusBarcode) {
                  barcodeInputRef.current?.focus();
                }
              }}
              style={[s.action, s.secondary, !canRefocusBarcode && s.disabled]}>
              <Text style={[s.actionText, s.secondaryText]}>
                Barkod alanına odaklan
              </Text>
            </Pressable>
            <Pressable
              testID="catalog-search-button" accessibilityRole="button"
              accessibilityState={{disabled: !canLookup}}
              disabled={!canLookup}
              onPress={() => {void lookup();}}
              style={[s.action, !canLookup && s.disabled]}>
              <Text style={s.actionText}>{busy ? 'Sorgulanıyor…' : 'Ürünü sorgula'}</Text>
            </Pressable>
            {!!notice && (
              <Text style={s.warning} testID="catalog-notice"
                accessibilityLiveRegion="polite">{notice}</Text>
            )}
            {visibleSupportCode ? (
              <Text testID="catalog-support-code" selectable
                accessibilityLiveRegion="polite" style={s.hint}>
                {'Destek istek kodu: ' + visibleSupportCode}
              </Text>
            ) : null}
            {visibleLookupDuration !== null ? (
              <Text testID="catalog-lookup-duration" style={s.hint}
                accessibilityRole="text"
                accessibilityLabel={'Son sunucu ürün sorgusu yaklaşık ' +
                  visibleLookupDuration + ' milisaniye. Okuyucu süresi dahil değil.'}>
                {'Son sunucu ürün sorgusu: yaklaşık ' +
                  visibleLookupDuration + ' ms. Okuyucu süresi dahil değil.'}
              </Text>
            ) : null}
            {foreground&&sessionHasValidScope(session)&&inTerminalEpoch()&&inCurrentTerminalSelection()&&terminalListLoaded&&timingSummary.summary?<Text testID="catalog-lookup-summary" style={s.hint} accessibilityRole="text">
              {'Yerel başarılı sunucu sorguları ('+timingSummary.summary.count+'): p50 '+timingSummary.summary.p50+' ms · p95 '+timingSummary.summary.p95+' ms. Okuyucu süresi dahil değil.'}
            </Text>:null}
            {showNetworkRetry ? (
              <ReadOnlyIdentityNetworkNotice
                palette={palette} testIDPrefix="catalog" enabled={canLookup}
                onRetry={() => {void lookup(false);}}/>
            ) : null}
            {shownFound ? (
              <View testID="catalog-found-item" style={s.card}>
                <View testID="catalog-found-summary" accessible={true}
                  accessibilityRole="text"
                  accessibilityLabel={shownFound.description + ', stok kodu ' +
                    shownFound.stockCode + ', barkod ' + shownFound.barcode +
                    '. Fiyat ve stok doğrulanmadı.'}>
                  <Text style={s.lineTitle}>{shownFound.description}</Text>
                  <Text style={s.hint}>{shownFound.stockCode + ' · ' + shownFound.barcode}</Text>
                </View>
                <Pressable
                  testID="catalog-add-button" accessibilityRole="button"
                  onPress={() => {
                    // Native event may arrive after a different operator/store
                    // has rendered but before effects retire the old FOUND.
                    if (!inCurrentTerminalScope()) return;
                    if (!found || latestFoundRef.current !== found ||
                        consumedFoundRef.current === found ||
                        !sessionHasValidScope(session) || !verifiedStore ||
                        shownFound.barcode !== barcode ||
                        !canAddCatalogItem(linesRef.current, shownFound)) {
                      setNotice('Liste sınırına ulaşıldı veya ürün kimliği değişti.');
                      return;
                    }
                    try {
                      // Consume before invoking the host so two native presses
                      // in one render cannot add the same FOUND identity twice.
                      consumedFoundRef.current = found;
                      onAdd(shownFound);
                      setFound(null);
                      setBarcode('');
                      setNotice('Ürün kimliği listeye eklendi. Satış ve ödeme kapalı.');
                    } catch {
                      consumedFoundRef.current = null;
                      setNotice('Ürün kimliği listeye eklenemedi. Adet veya kayıt sınırını kontrol et.');
                    }
                  }}
                  style={s.action}>
                  <Text style={s.actionText}>Ürünü taslağa ekle</Text>
                </Pressable>
              </View>
            ) : null}
          </>
        )}
      </View>
      <View style={s.card} testID="catalog-basket">
        <Text testID="catalog-basket-count" style={s.title}>Ürün listesi · {catalogDraftItemCount(scopedLines)} adet</Text>
        <TextInput
          testID="basket-search-input"
          accessibilityLabel="Listedeki ürünleri ara"
          style={s.input}
          value={basketSearch}
          onChangeText={value => {
            if (inCurrentTerminalScope()) setBasketSearch(value);
          }}
          placeholder="Ad, barkod veya stok kodu ara"
          placeholderTextColor={palette.muted}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={64}
        />
        <View style={[s.row, {marginTop: space.sm}]} testID="basket-sort-choices">
          {([
            ['entered', 'Eklenme sırası'],
            ['name', 'Ürün adı A-Z'],
            ['quantity', 'Adet: çoktan aza'],
          ] as const).map(([mode, label]) => (
            <Pressable
              key={mode}
              testID={'basket-sort-' + mode}
              accessibilityRole="radio"
              accessibilityLabel={'Ürünleri sırala: ' + label}
              accessibilityState={{checked: basketSort === mode}}
              onPress={() => {
                if (inCurrentTerminalScope()) setBasketSort(mode);
              }}
              style={[s.qtyButton, {paddingHorizontal: space.md, marginTop: space.sm},
                basketSort === mode && {borderColor: palette.accent, borderWidth: 2}]}>
              <Text style={s.secondaryText}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {basketSearch.trim() ? (
          <Text style={s.hint} testID="basket-search-count">
            {visibleLines.length + ' / ' + scopedLines.length + ' ürün gösteriliyor'}
          </Text>
        ) : null}
        <Text style={s.warning}>
          Bu liste yalnızca bu oturumda ürün kimliği taslağıdır.
          Fiyat, KDV, stok ve tahsilat hesaplanmaz. Satış başlatılamaz.
        </Text>
        {visibleLines.map(line => (
          <CatalogBasketLine
            key={basketEditorEpoch.current.serial + ':' + line.barcode}
            palette={palette}
            line={line}
            onQuantity={(barcode, quantity) => {
              // A native event from an old row must not overwrite a newer
              // quantity, a removed/re-added identity, or another store scope.
              const current = linesRef.current.find(item => item.barcode === barcode);
              if (barcode !== line.barcode || current !== line ||
                  basketSearchState !== basketSearchRef.current ||
                  !inTerminalEpoch() ||
                  !sessionHasValidScope(session) || !verifiedStore ||
                  currentScope.current.session !== session ||
                  currentScope.current.baseUrl !== baseUrl ||
                  currentScope.current.merchantId !== verifiedStore.merchantId ||
                  currentScope.current.storeId !== verifiedStore.storeId) return;
              onQuantity(barcode, quantity);
            }}
          />
        ))}
        {scopedLines.length > 0 && visibleLines.length === 0 ? (
          <Text testID="basket-search-empty" style={s.hint}>
            Aramayla eşleşen ürün yok. Listedeki ürünler silinmedi.
          </Text>
        ) : null}
        {scopedLines.length > 0 ? (
          <>
            <Pressable testID="basket-clear" accessibilityRole="button"
              onPress={() => {
                if (!inCurrentTerminalScope() || !isCurrentClearAction()) return;
                const fingerprint = JSON.stringify(scopedLines);
                if (fingerprint !== JSON.stringify(linesRef.current)) return;
                if (!confirmClear || !clearIntent) {
                  if (clearIntentRef.current !== null) return;
                  clearActionEpoch.current.generation++;
                  const intent = {fingerprint};
                  clearIntentRef.current = intent;
                  setClearIntent(intent);
                  setConfirmClear(true);
                  return;
                }
                // Stale onPress must not clear a new intent with the same lines.
                if (clearIntentRef.current !== clearIntent ||
                    fingerprint !== clearIntent.fingerprint ||
                    currentScope.current.session !== session ||
                    currentScope.current.merchantId !== verifiedStore?.merchantId ||
                    currentScope.current.storeId !== verifiedStore?.storeId ||
                    !sessionHasValidScope(session)) return;
                clearActionEpoch.current.generation++;
                clearIntentRef.current = null;
                setClearIntent(null);
                setConfirmClear(false);
                onClear();
              }}
              style={[s.action, s.secondary]}>
              <Text style={[s.actionText, s.secondaryText]}>
                {confirmClear ? 'Tüm ürünleri silmeyi onayla' : 'Listeyi temizle'}
              </Text>
            </Pressable>
            {confirmClear ? (
              <>
                <Text testID="basket-clear-warning" style={s.warning}>
                  Bu işlem geçerli ürün listesini siler. Geri almak için
                  sunucuda ayrıca kaydedilmiş bir taslak gerekir.
                </Text>
                <Pressable testID="basket-clear-cancel" accessibilityRole="button"
                  onPress={() => {
                    if (!inCurrentTerminalScope() || !isCurrentClearAction() ||
                        !clearIntent || clearIntentRef.current !== clearIntent) return;
                    clearActionEpoch.current.generation++;
                    clearIntentRef.current = null;
                    setClearIntent(null);
                    setConfirmClear(false);
                  }}
                  style={[s.action, s.secondary]}>
                  <Text style={[s.actionText, s.secondaryText]}>Vazgeç</Text>
                </Pressable>
              </>
            ) : null}
          </>
        ) : <Text style={s.hint}>Henüz ürün eklenmedi.</Text>}
      </View>
      {session && verifiedStore && sessionHasValidScope(session) &&
       UUID.test(terminalId) && visibleTerminals.some(t =>
         t.id === terminalId && canSelectTerminal(t)) ? (
        <>
        <InternalProductSearchDialog
          key={'internal-search:' + session.user.id + ':' +
            verifiedStore.merchantId + ':' + verifiedStore.storeId + ':' + terminalId}
          palette={palette} baseUrl={baseUrl} session={session}
          store={verifiedStore} terminalId={terminalId}/>
        <IdentityDraftPanel
          key={session.user.id + ':' + verifiedStore.merchantId + ':' +
            verifiedStore.storeId + ':' + terminalId}
          palette={palette}
          baseUrl={baseUrl}
          session={session}
          store={verifiedStore}
          terminalId={terminalId}
          lines={lines}
          onReplace={items => {
            if (inCurrentChildBasketScope()) onReplace(items);
          }}
          onDraftEvidence={value=>{if(inCurrentChildBasketScope()){draftEvidenceRef.current=value;onDraftEvidence?.(value);}}}
          adoptedDraft={loadedHistoryDraft}
          deletedDraftId={deletedSavedDraftId}
        />
        <BulkBarcodePanel
          key={'batch:' + session.user.id + ':' + verifiedStore.merchantId +
            ':' + verifiedStore.storeId + ':' + terminalId}
          palette={palette} baseUrl={baseUrl} session={session}
          store={verifiedStore} terminalId={terminalId}
          lines={lines} onBatchAdd={items => {
            if (inCurrentChildBasketScope()) onBatchAdd(items);
          }}
        />
        <OwnDraftHistoryPanel
          key={'history:' + session.user.id + ':' + verifiedStore.merchantId + ':' +
            verifiedStore.storeId + ':' + terminalId}
          palette={palette}
          baseUrl={baseUrl}
          session={session}
          store={verifiedStore}
          terminalId={terminalId}
          lines={lines}
          onDeleted={draftId => {
            if (!inCurrentChildBasketScope()) return;
            setDeletedSavedDraftId(draftId);
            setLoadedHistoryDraft(previous =>
              previous?.draftId === draftId ? null : previous);
          }}
          onRestore={snapshot => {
            if (!inCurrentChildBasketScope()) return;
            onReplace(snapshot.items.map(item => ({
              barcode: item.barcode, stockCode: item.stockCode,
              description: item.description, quantity: item.quantity,
            })));
            setLoadedHistoryDraft(snapshot);
          }}
        />
        </>
      ) : null}
    </View>
  );
}
