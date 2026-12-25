import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {useForegroundReadGate} from '../terminal/useForegroundReadGate';
import {useTerminalScopeIdentity} from '../terminal/useTerminalScopeIdentity';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, type CatalogIdentityItem,
} from '../../infrastructure/http/PosApiClient';
import type {CatalogDraftLine} from './catalogDraftModel';
import {
  MAX_BARCODE_BATCH_SCANS, parseBarcodeBatch, planVerifiedBarcodeBatch,
  type VerifiedBarcodeBatchPlan,
} from './barcodeBatchModel';
import {
  sessionHasValidScope, type PosSessionSnapshot, type PosStoreSelection,
} from '../session/posSessionModel';

type Props = Readonly<{
  palette: PosPalette;
  baseUrl: string;
  session: PosSessionSnapshot;
  store: PosStoreSelection;
  terminalId: string;
  lines: readonly CatalogDraftLine[];
  onBatchAdd(items: readonly CatalogIdentityItem[]): void;
}>;

type Preview = Readonly<{
  scanned: readonly string[];
  identities: readonly CatalogIdentityItem[];
  planned: VerifiedBarcodeBatchPlan;
  fingerprint: string;
}>;

/**
 * Explicit two-step identity-only batch scan. Never create a sale, payment,
 * stock reservation or backend draft automatically.
 */
export default function BulkBarcodePanel({
  palette, baseUrl, session, store, terminalId, lines, onBatchAdd,
}: Props) {
  const [raw, setRaw] = useState('');
  const rawRef = useRef('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  // A rendered approval belongs to exactly one preview request.
  const previewRef = useRef<Preview | null>(null);
  const generation = useRef(0);
  const [actionRevision, setActionRevision] = useState(0);
  // Every accepted edit, verification or cancellation retires the current
  // rendered verify action. A revision update also renders A -> B -> A edits.
  const advanceGeneration = useCallback(() => {
    const ticket = ++generation.current;
    setActionRevision(ticket);
    return ticket;
  }, []);
  const pending = useRef(false);
  const {scope,isCurrent:currentScope}=useTerminalScopeIdentity({session,baseUrl,merchantId:store.merchantId,storeId:store.storeId});
  const {current:inForeground,active:foreground}=useForegroundReadGate(()=>{
    advanceGeneration();pending.current=false;previewRef.current=null;setPreview(null);
    rawRef.current='';setRaw('');setBusy(false);setNotice('');
  });
  // Latest render wins over native handlers retained from an old operator.
  const latestScope = useRef({session, baseUrl, store, terminalId});
  latestScope.current = {session, baseUrl, store, terminalId};
  const linesRef = useRef(lines);
  linesRef.current = lines;
  const s = StyleSheet.create({
    card: {backgroundColor: palette.surface, borderWidth: 1,
      borderColor: palette.border, borderRadius: 16,
      padding: space.lg, marginTop: space.md},
    title: {color: palette.ink, fontSize: 18, fontWeight: '800'},
    hint: {color: palette.muted, marginTop: space.sm,
      lineHeight: 21, fontSize: 14},
    input: {minHeight: layoutTokens.minTouchTarget * 3,
      color: palette.ink, backgroundColor: palette.canvas,
      borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      padding: space.md, marginTop: space.md, fontSize: 16,
      textAlignVertical: 'top'},
    action: {minHeight: layoutTokens.minTouchTarget,
      justifyContent: 'center', borderRadius: 10,
      backgroundColor: palette.surfaceAlt, borderWidth: 1,
      borderColor: palette.border, paddingHorizontal: space.md,
      marginTop: space.md},
    text: {color: palette.ink, fontSize: 15, fontWeight: '700'},
    warning: {color: palette.caution, marginTop: space.md, lineHeight: 21},
    disabled: {opacity: 0.45},
    change: {borderTopWidth: 1, borderTopColor: palette.border,
      marginTop: space.md, paddingTop: space.md},
  });

  const authorizedScope = () => currentScope() && latestScope.current.session === session &&
    latestScope.current.baseUrl === baseUrl &&
    latestScope.current.terminalId === terminalId &&
    latestScope.current.store.merchantId === store.merchantId &&
    latestScope.current.store.storeId === store.storeId &&
    sessionHasValidScope(session) &&
    session.context.merchants.some(m =>
      m.id === store.merchantId && m.stores.some(x => x.id === store.storeId));
  const authorized=()=>inForeground()&&authorizedScope();

  useEffect(() => () => {generation.current++; previewRef.current = null;}, []);
  useEffect(() => {
    advanceGeneration();
    pending.current = false;
    setBusy(false);
    previewRef.current = null;
    setPreview(null);
    setNotice('');
  }, [scope,terminalId,advanceGeneration]);
  useEffect(() => {
    advanceGeneration();
    pending.current = false;
    previewRef.current = null;
    setPreview(null);
    setBusy(false);
  }, [lines, advanceGeneration]);

  function edit(value: string) {
    if (!authorized()) return;
    advanceGeneration();
    pending.current = false;
    rawRef.current = value;
    setRaw(value);
    previewRef.current = null;
    setPreview(null);
    setBusy(false);
    setNotice('');
  }

  /**
   * The API validates exact FOUND barcode, JWT and same-tenant terminal. A
   * bounded group of three read-only lookups avoids unbounded request bursts.
   */
  async function verify(scanned: readonly string[], ticket: number) {
    if(ticket!==generation.current||!authorized())throw new Error('STALE_BARCODE_BATCH');
    const bearer=session.accessToken;
    const api = createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000});
    const unique = [...new Set(scanned)];
    const identities = new Map<string, CatalogIdentityItem>();
    for (let i = 0; i < unique.length; i += 3) {
      if(ticket!==generation.current||!authorized())throw new Error('STALE_BARCODE_BATCH');
      const group = unique.slice(i, i + 3);
      const rows = await Promise.all(group.map(barcode => api.lookupCatalog({
        accessToken: bearer,
        merchantId: store.merchantId, storeId: store.storeId, terminalId, barcode,
      })));
      if (ticket !== generation.current || !authorized()) {
        throw new Error('STALE_BARCODE_BATCH');
      }
      group.forEach((barcode, index) => {
        const result = rows[index];
        if (result.status !== 'FOUND' || !result.item ||
            result.item.barcode !== barcode) {
          throw new Error('UNVERIFIED_BARCODE_BATCH');
        }
        identities.set(barcode, result.item);
      });
    }
    return scanned.map(barcode => {
      const item = identities.get(barcode);
      if (!item) throw new Error('UNVERIFIED_BARCODE_BATCH');
      return item;
    });
  }

  async function prepare() {
    if (busy || !raw.trim() || pending.current || !authorized() ||
        actionRevision !== generation.current || rawRef.current !== raw) return;
    const ticket = advanceGeneration();
    let scanned: string[];
    try {
      scanned = parseBarcodeBatch(raw);
    } catch {
      previewRef.current = null;
      setPreview(null);
      setNotice('Her satıra geçerli bir barkod yaz. En fazla 12 barkod okunabilir.');
      return;
    }
    const fingerprint = JSON.stringify(linesRef.current);
    pending.current = true;
    setBusy(true);
    setNotice('');
    previewRef.current = null;
    setPreview(null);
    try {
      const identities = await verify(scanned, ticket);
      if (ticket !== generation.current || !authorized() ||
          fingerprint !== JSON.stringify(linesRef.current)) return;
      const planned = planVerifiedBarcodeBatch(linesRef.current, scanned, identities);
      const nextPreview = {scanned, identities, planned, fingerprint};
      previewRef.current = nextPreview;
      setPreview(nextPreview);
      setNotice('Bütün barkodlar doğrulandı. Sepet henüz değişmedi.');
    } catch {
      if (ticket === generation.current && authorized()) {
        setNotice('Toplu doğrulama tamamlanamadı. Hiçbir ürün eklenmedi.');
      }
    } finally {
      if (ticket === generation.current && authorized()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  function exclude(expected: Preview, barcode: string, mode: 'one' | 'all') {
    if (busy || pending.current || !authorized() || previewRef.current !== expected ||
        expected.fingerprint !== JSON.stringify(linesRef.current)) return;
    const index = expected.scanned.indexOf(barcode);
    if (index < 0) return;
    // One-scan correction is only offered for repeated exact barcodes. Remove
    // the last matching occurrence to preserve the order of surviving scans.
    if (mode === 'one' && index === expected.scanned.lastIndexOf(barcode)) return;
    const last = expected.scanned.lastIndexOf(barcode);
    const remaining = expected.scanned.filter((code, position) =>
      mode === 'one' ? position !== last : code !== barcode);
    // Editing the input retires the entire approval. Never alter existing lines.
    edit(remaining.join('\n'));
    setNotice(remaining.length
      ? mode === 'one'
        ? 'Bir okuma çıkarıldı. Kalan barkodları yeniden doğrula.'
        : 'Barkod toplu listeden çıkarıldı. Kalan barkodları yeniden doğrula.'
      : 'Toplu liste boş. Sepet değişmedi.');
  }

  async function apply(expected: Preview) {
    if (pending.current || !authorized() ||
        previewRef.current !== expected || preview !== expected) return;
    const approved = expected;
    if (approved.fingerprint !== JSON.stringify(linesRef.current)) {
      previewRef.current = null;
      setPreview(null);
      setNotice('Sepet değişti. Toplu eklemeyi yeniden doğrula.');
      return;
    }
    const ticket = advanceGeneration();
    pending.current = true;
    setBusy(true);
    previewRef.current = null;
    setPreview(null); // Double tap must never submit twice.
    setNotice('');
    try {
      // Revalidate the exact identities and basket immediately before
      // committing one atomic local reducer action.
      const verified = await verify(approved.scanned, ticket);
      if (ticket !== generation.current || !authorized() ||
          approved.fingerprint !== JSON.stringify(linesRef.current) ||
          JSON.stringify(verified) !== JSON.stringify(approved.identities)) {
        if (ticket === generation.current && authorized()) {
          setNotice('Sepet veya ürün kimliği değişti. Hiçbir ürün eklenmedi.');
        }
        return;
      }
      const currentPlan = planVerifiedBarcodeBatch(
        linesRef.current, approved.scanned, verified);
      if (JSON.stringify(currentPlan.lines) !==
          JSON.stringify(approved.planned.lines)) {
        setNotice('Ürün taslağı değişti. Hiçbir ürün eklenmedi.');
        return;
      }
      onBatchAdd(verified);
      rawRef.current = '';
      setRaw('');
      setNotice('Doğrulanmış barkodlar tek adımda listeye eklendi. Ödeme yapılmadı.');
    } catch {
      if (ticket === generation.current && authorized()) {
        setNotice('Son doğrulama başarısız. Sepet korunuyor.');
      }
    } finally {
      if (ticket === generation.current && authorized()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  if (!authorizedScope()) return null;
  return (
    <View testID="catalog-batch-panel" style={s.card}>
      <Text style={s.title}>Toplu barkod ekle · UNPRICED</Text>
      <Text style={s.hint}>
        Her satıra bir barkod gir (en fazla {MAX_BARCODE_BATCH_SCANS}).
        Aynı barkod tekrarlanırsa adedi artar. Tüm barkodlar sunucuda
        doğrulanmadan ürün listesi değişmez.
      </Text>
      <TextInput testID="catalog-batch-input" accessibilityLabel="Toplu barkod listesi"
        style={s.input} value={raw} onChangeText={edit} multiline editable={foreground}
        maxLength={820} autoCapitalize="none" autoCorrect={false}
        placeholder="Her satıra bir barkod" placeholderTextColor={palette.muted}/>
      <Pressable testID="catalog-batch-verify" accessibilityRole="button"
        disabled={!foreground || busy || !raw.trim()}
        accessibilityState={{disabled: !foreground || busy || !raw.trim()}}
        onPress={() => {void prepare();}}
        style={[s.action, (busy || !raw.trim()) && s.disabled]}>
        <Text style={s.text}>{busy ? 'Doğrulanıyor…' : 'Tüm barkodları doğrula'}</Text>
      </Pressable>
      {foreground && preview && previewRef.current === preview &&
          preview.fingerprint === JSON.stringify(lines) ? (
        <View testID="catalog-batch-preview">
          <Text testID="catalog-batch-summary" style={s.hint}>
            {'Barkod: ' + preview.planned.scans +
             ' · Yeni ürün: ' + preview.planned.addedProducts +
             ' · Adedi artan ürün: ' + preview.planned.changedProducts}
          </Text>
          <Text style={s.hint}>
            Önizleme fiyat veya stok doğrulaması değildir. Son onaydan önce
            sunucu ürün kimlikleri tekrar doğrulanacak.
          </Text>
          {preview.planned.changes.map(row => (
            <View key={row.barcode} testID={'catalog-batch-change-' + row.barcode}
              style={s.change}>
              <View accessible accessibilityLabel={row.description + ', barkod ' + row.barcode +
                ', sepette ' + row.before + ' adet, eklenecek ' + row.added +
                ' adet, toplam ' + row.quantity + ' adet'}>
                <Text style={s.text}>{row.description}</Text>
                <Text style={s.hint}>{row.stockCode + ' · ' + row.barcode}</Text>
                <Text style={s.hint}>{'Sepette ' + row.before + ' + ' + row.added +
                  ' = ' + row.quantity + ' adet'}</Text>
              </View>
              {row.added > 1 ? (
                <Pressable testID={'catalog-batch-exclude-one-' + row.barcode}
                  accessibilityRole="button" disabled={busy}
                  accessibilityState={{disabled: busy}}
                  accessibilityLabel={row.description + ', ' + row.barcode +
                    ' barkodunun bir okumasını toplu listeden çıkar'}
                  onPress={() => exclude(preview, row.barcode, 'one')} style={s.action}>
                  <Text style={s.text}>Bir adet çıkar</Text>
                </Pressable>
              ) : null}
              <Pressable testID={'catalog-batch-exclude-' + row.barcode}
                accessibilityRole="button" disabled={busy}
                accessibilityState={{disabled: busy}}
                accessibilityLabel={row.description + ', ' + row.barcode +
                  ' barkodunun tüm okumalarını toplu listeden çıkar'}
                onPress={() => exclude(preview, row.barcode, 'all')} style={s.action}>
                <Text style={s.text}>{row.added > 1 ? 'Tüm okumaları çıkar' : 'Toplu listeden çıkar'}</Text>
              </Pressable>
            </View>
          ))}
          <Pressable testID="catalog-batch-apply" accessibilityRole="button"
            disabled={busy} accessibilityState={{disabled: busy}}
            onPress={() => {void apply(preview);}} style={s.action}>
            <Text style={s.text}>Doğrula ve toplu eklemeyi onayla</Text>
          </Pressable>
          <Pressable testID="catalog-batch-cancel" accessibilityRole="button"
            disabled={busy} accessibilityState={{disabled: busy}}
            onPress={() => {
              if (!authorized() || previewRef.current !== preview) return;
              advanceGeneration();
              previewRef.current = null;
              setPreview(null);
              setNotice('Toplu ekleme iptal edildi.');
            }}
            style={s.action}>
            <Text style={s.text}>Vazgeç</Text>
          </Pressable>
        </View>
      ) : null}
      {notice ? (
        <Text testID="catalog-batch-notice" style={s.warning}
          accessibilityLiveRegion="polite">{notice}</Text>
      ) : null}
    </View>
  );
}
