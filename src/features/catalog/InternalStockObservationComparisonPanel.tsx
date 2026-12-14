import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type InternalUnverifiedStockObservation,
  type InternalStockObservationComparison,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';

type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string;
  observations: readonly InternalUnverifiedStockObservation[];
}>;
type Scope = Props & Readonly<{
  bearer: string; expiresAt: string; role: string;
  userId: string; context: PosSessionSnapshot['context'];
}>;
type Selection = Readonly<{
  scope: Scope; fromId: string | null; toId: string | null;
}>;
type Outcome = Readonly<{
  scope: Scope; fromId: string; toId: string;
  comparison: InternalStockObservationComparison;
}>;
type Notice = Readonly<{scope: Scope; message: string}>;

const emptySelection = (scope: Scope): Selection => ({
  scope, fromId: null, toId: null,
});
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const allowedRole = (role: string) => role === 'OWNER' || role === 'MANAGER';
const validCount = (quantity: number) => Number.isSafeInteger(quantity) &&
  quantity >= 0 && quantity <= 1000000000000;

function errorMessage(error: unknown): string {
  if (!(error instanceof PosApiFailure)) return 'Onaysız sayım farkı alınamadı.';
  if (error.kind === 'UNAUTHORIZED') return 'Oturum sona erdi. Yeniden giriş yap.';
  if (error.kind === 'FORBIDDEN') return 'Sayım karşılaştırması için yetkin yok.';
  if (error.kind === 'HTTP_ERROR' && error.status === 404) {
    return 'Onaysız sayım karşılaştırması bu sunucuda kapalı veya bulunamadı.';
  }
  if (error.kind === 'INVALID_RESPONSE') return 'Sayım farkı doğrulanamadı.';
  if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE') {
    return 'Bağlantı yok. Önceki sayım farkı temizlendi.';
  }
  return 'Onaysız sayım karşılaştırması tamamlanamadı.';
}

/**
 * Explicit comparison of immutable proposed count observations.
 * A signed difference is NEVER a stock movement, stock balance or sale permission.
 */
export default function InternalStockObservationComparisonPanel({
  palette, baseUrl, session, merchantId, storeId, observations,
}: Props) {
  const role = session.context.merchants.find(m => m.id === merchantId)?.role ?? '';
  const next: Scope = {
    palette, baseUrl, session, merchantId, storeId, observations, role,
    bearer: session.accessToken, expiresAt: session.accessTokenExpiresAt,
    userId: session.user.id, context: session.context,
  };
  const scopeRef = useRef<Scope>(next);
  const old = scopeRef.current;
  if (old.session !== next.session || old.bearer !== next.bearer ||
      old.expiresAt !== next.expiresAt || old.userId !== next.userId ||
      old.context !== next.context || old.merchantId !== next.merchantId ||
      old.storeId !== next.storeId || old.role !== next.role ||
      old.baseUrl !== next.baseUrl || old.observations !== next.observations) {
    scopeRef.current = next;
  }
  const scope = scopeRef.current;
  const [choice, setChoice] = useState<Selection>(() => emptySelection(scope));
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const epoch = useRef(0);
  const intent = useRef(0);
  const renderedIntent = intent.current;
  const pending = useRef(false);
  const mounted = useRef(true);

  function permitted() {
    const merchant = session.context.merchants.find(m => m.id === merchantId);
    return sessionHasValidScope(session) &&
      !!merchant && allowedRole(merchant.role) &&
      merchant.stores.some(store => store.id === storeId) &&
      same(session.user.id, session.context.userId) &&
      session.accessToken === scope.bearer &&
      session.accessTokenExpiresAt === scope.expiresAt &&
      session.context === scope.context &&
      session.user.id === scope.userId && merchant.role === scope.role;
  }
  const current = () => AppState.currentState === 'active' &&
    mounted.current && scopeRef.current === scope && permitted();

  const reset = () => {
    epoch.current++;
    intent.current++;
    pending.current = false;
    setChoice(emptySelection(scopeRef.current));
    setOutcome(null);
    setNotice(null);
    setBusy(false);
  };
  useEffect(() => {
    reset();
  }, [session, session.accessToken, session.accessTokenExpiresAt, session.context,
    session.user.id, baseUrl, merchantId, storeId, role, observations]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      // Invalidate even an A -> B -> A replay of an earlier scope/choice.
      scopeRef.current = {...scopeRef.current};
      reset();
    });
    return () => listener.remove();
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      // mounted=false and a fresh scope object revoke every captured request
      // and retained callback, including StrictMode effect replay. No stale
      // ref .current counter needs to be read during effect cleanup.
      mounted.current = false;
      pending.current = false;
      scopeRef.current = {...scopeRef.current};
    };
  }, []);

  if (!permitted()) return null;
  const selected = choice.scope === scope ? choice : emptySelection(scope);
  const rows = scope.observations;
  const from = rows.find(x => selected.fromId !== null && same(x.id, selected.fromId));
  const to = rows.find(x => selected.toId !== null && same(x.id, selected.toId));
  const compatible = !!from && !!to && !same(from.id, to.id) &&
    same(from.merchantId, merchantId) && same(to.merchantId, merchantId) &&
    same(from.storeId, storeId) && same(to.storeId, storeId) &&
    same(from.productId, to.productId) &&
    same(from.unitProposalId, to.unitProposalId) &&
    from.status === 'PROPOSED_UNVERIFIED' && to.status === 'PROPOSED_UNVERIFIED' &&
    validCount(from.quantityAtoms) && validCount(to.quantityAtoms);
  const canCompare = current() && compatible && !busy && !pending.current;
  const shown = outcome?.scope === scope &&
    outcome.fromId === selected.fromId && outcome.toId === selected.toId
    ? outcome.comparison : null;
  const message = notice?.scope === scope ? notice.message : '';

  function choose(kind: 'fromId' | 'toId', id: string) {
    if (!current() || renderedIntent !== intent.current ||
        scopeRef.current.observations !== observations ||
        !rows.some(x => same(x.id, id))) return;
    epoch.current++;
    intent.current++;
    pending.current = false;
    setBusy(false);
    setOutcome(null);
    setNotice(null);
    const oldChoice = choice.scope === scope ? choice : emptySelection(scope);
    setChoice({...oldChoice, [kind]: id});
  }

  async function compare() {
    if (!canCompare || pending.current || !current() ||
        renderedIntent !== intent.current ||
        !from || !to || scopeRef.current.observations !== observations) return;
    const first = from, second = to;
    const requestEpoch = ++epoch.current;
    // Consume this exact enabled gesture before dispatch. A fresh rendered
    // submit can retry explicitly after success or failure, but old events cannot.
    intent.current++;
    pending.current = true;
    setBusy(true);
    setOutcome(null);
    setNotice(null);
    try {
      const result = await createPosApiClient({
        baseUrl: baseUrl.trim(), timeoutMs: 8000,
      }).compareInternalStockObservations({
        accessToken: scope.bearer, merchantId, storeId,
        fromId: first.id, toId: second.id,
      });
      if (requestEpoch !== epoch.current || !current()) return;
      if (!same(result.merchantId, merchantId) || !same(result.storeId, storeId) ||
          !same(result.fromId, first.id) || !same(result.toId, second.id) ||
          !same(result.productId, first.productId) ||
          !same(result.productId, second.productId) ||
          !same(result.unitProposalId, first.unitProposalId) ||
          !same(result.unitProposalId, second.unitProposalId) ||
          result.fromCountAtoms !== first.quantityAtoms ||
          result.toCountAtoms !== second.quantityAtoms ||
          !Number.isSafeInteger(result.deltaCountAtoms) ||
          result.deltaCountAtoms !== second.quantityAtoms - first.quantityAtoms ||
          result.status !== 'COMPARISON_ONLY_UNVERIFIED') {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      setOutcome({scope, fromId: first.id, toId: second.id, comparison: result});
    } catch (error) {
      if (requestEpoch !== epoch.current || !current()) return;
      setOutcome(null);
      setNotice({scope, message: errorMessage(error)});
    } finally {
      if (requestEpoch === epoch.current && current()) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  const styles = StyleSheet.create({
    panel: {backgroundColor: palette.surfaceAlt, borderColor: palette.border,
      borderWidth: 1, borderRadius: 12, padding: space.md, marginTop: space.lg},
    title: {color: palette.ink, fontSize: 16, fontWeight: '800'},
    hint: {color: palette.muted, fontSize: 14, lineHeight: 21, marginTop: space.sm},
    row: {borderTopWidth: 1, borderTopColor: palette.border, marginTop: space.md,
      paddingTop: space.md},
    rowText: {color: palette.ink, fontSize: 14, fontWeight: '700'},
    actions: {flexDirection: 'row', gap: space.sm, marginTop: space.sm},
    action: {flex: 1, borderColor: palette.border, borderWidth: 1,
      borderRadius: 10, minHeight: layoutTokens.minTouchTarget,
      alignItems: 'center', justifyContent: 'center',
      paddingHorizontal: space.sm},
    actionText: {color: palette.ink, fontWeight: '700', fontSize: 14},
    compare: {backgroundColor: palette.surface, borderColor: palette.border,
      borderWidth: 1, borderRadius: 10, minHeight: layoutTokens.minTouchTarget,
      alignItems: 'center', justifyContent: 'center', marginTop: space.md},
    disabled: {opacity: 0.45},
    result: {color: palette.ink, fontSize: 16, fontWeight: '800', marginTop: space.md},
    notice: {color: palette.caution, lineHeight: 21, marginTop: space.md},
  });

  return (
    <View testID="unverified-count-comparison-panel" style={styles.panel}>
      <Text style={styles.title}>İki onaysız sayımı karşılaştır</Text>
      <Text style={styles.hint}>
        İki geçmiş gözlemi seç. Fark sadece sayım atomları arasındadır.
        Satılabilir stok, onaylı birim, rezervasyon veya stok hareketi değildir.
      </Text>
      {rows.map(row => (
        <View key={row.id} style={styles.row}>
          <Text style={styles.rowText}>
            {row.id + ' · ' + String(row.quantityAtoms) + ' atom (ONAYSIZ)'}
          </Text>
          <View style={styles.actions}>
            <Pressable testID={'unverified-count-compare-from-' + row.id}
              accessibilityRole="button" accessibilityLabel="İlk sayım olarak seç"
              accessibilityState={{selected: selected.fromId === row.id}}
              style={styles.action} onPress={() => choose('fromId', row.id)}>
              <Text style={styles.actionText}>
                {selected.fromId === row.id ? 'İlk ✓' : 'İlk sayım'}
              </Text>
            </Pressable>
            <Pressable testID={'unverified-count-compare-to-' + row.id}
              accessibilityRole="button" accessibilityLabel="İkinci sayım olarak seç"
              accessibilityState={{selected: selected.toId === row.id}}
              style={styles.action} onPress={() => choose('toId', row.id)}>
              <Text style={styles.actionText}>
                {selected.toId === row.id ? 'İkinci ✓' : 'İkinci sayım'}
              </Text>
            </Pressable>
          </View>
        </View>
      ))}
      {from && to && !compatible ? (
        <Text testID="unverified-count-compare-incompatible" style={styles.notice}>
          Karşılaştırma için farklı iki sayım aynı ürün ve onaysız birim kimliğine ait olmalı.
        </Text>
      ) : null}
      <Pressable testID="unverified-count-compare-submit"
        accessibilityRole="button"
        accessibilityState={{disabled: !canCompare}}
        disabled={!canCompare}
        style={[styles.compare, !canCompare && styles.disabled]}
        onPress={() => {void compare();}}>
        <Text style={styles.actionText}>{busy ? 'Karşılaştırılıyor…' : 'Onaysız farkı göster'}</Text>
      </Pressable>
      {shown ? (
        <View testID="unverified-count-compare-result">
          <Text style={styles.result}>
            {'ONAYSIZ FARK: ' + (shown.deltaCountAtoms > 0 ? '+' : '') +
              String(shown.deltaCountAtoms) + ' atom'}
          </Text>
          <Text style={styles.hint}>STOK BAKİYESİ DEĞİL. Satış yetkisi vermez.</Text>
        </View>
      ) : null}
      {!!message ? (
        <Text testID="unverified-count-compare-notice"
          accessibilityLiveRegion="polite" style={styles.notice}>{message}</Text>
      ) : null}
    </View>
  );
}
