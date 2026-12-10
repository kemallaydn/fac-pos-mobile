import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AppState, Platform, Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {createPosApiClient, PosApiFailure, type InternalUnverifiedCategory,
  type InternalCategoryReviewEvidence} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from '../session/posSessionModel';
import {createCategoryReviewSubmission, type CategoryReviewJournal,
  type CategoryReviewTarget} from './createCategoryReviewSubmission';

/** Supplied only by the future explicit Android debug/native runtime composition. */
export type CategoryReviewOperatorRuntime = Readonly<{
  available(): boolean;
  journal: CategoryReviewJournal;
  readReadiness(input: Readonly<{baseUrl: string; accessToken: string;
    merchantId: string; storeId: string; categoryId: string}>): Promise<unknown>;
}>;
type Props = Readonly<{
  palette: PosPalette; baseUrl: string; session: PosSessionSnapshot;
  merchantId: string; storeId: string; category: InternalUnverifiedCategory | null;
  runtime: CategoryReviewOperatorRuntime;
}>;
type Scope = Readonly<{
  baseUrl: string; session: PosSessionSnapshot; context: PosSessionSnapshot['context'];
  bearer: string; expiry: string; actorId: string; merchantId: string; storeId: string;
  runtime: CategoryReviewOperatorRuntime; admitted: boolean;
}>;
type Selection = Readonly<{scope: Scope; source: InternalUnverifiedCategory | null;
  category: InternalUnverifiedCategory | null}>;
type Operation = Readonly<{selection: Selection; generation: number; requiresCategory: boolean}>;
type Decision = CategoryReviewTarget['decision'];
type Frame = Readonly<{
  selection: Selection; version?: string; decision?: Decision; confirmed?: boolean;
  message?: string; kind?: 'sent' | 'observed' | 'empty' | 'error';
}>;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const decisionLabels: Record<Decision, string> = {
  NEEDS_REVISION: 'Düzeltme gerekli',
  READY_FOR_FURTHER_VERIFICATION: 'Ek doğrulama gerekli',
};
function admitted(session: PosSessionSnapshot, merchantId: string, storeId: string,
    runtime: CategoryReviewOperatorRuntime) {
  try {
    return __DEV__ && Platform.OS === 'android' && runtime.available() === true &&
      sessionHasValidScope(session) && session.context.merchants.some(m =>
        same(m.id, merchantId) && m.role === 'OWNER' &&
        m.stores.some(store => same(store.id, storeId)));
  } catch {
    return false;
  }
}
function allowed(scope: Scope) {
  const {session} = scope;
  return scope.admitted && admitted(session, scope.merchantId, scope.storeId, scope.runtime) &&
    session.context === scope.context && session.accessToken === scope.bearer &&
    session.accessTokenExpiresAt === scope.expiry && session.user.id === scope.actorId;
}
function selected(selection: Selection) {
  const {category, source, scope} = selection;
  return !!category && !!source && same(category.merchantId, scope.merchantId) &&
    category.status === 'PROPOSED_UNVERIFIED' &&
    source.id === category.id && source.merchantId === category.merchantId &&
    source.originStoreId === category.originStoreId && source.status === category.status &&
    source.code === category.code && source.displayName === category.displayName;
}
function readinessVersion(value: unknown, scope: Scope, categoryId: string): string {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Category review readiness unavailable');
  }
  const row = value as Record<string, unknown>;
  if (Object.keys(row).length !== 5 ||
      !['merchantId', 'storeId', 'categoryId', 'expectedVersion', 'status'].every(
        key => Object.prototype.hasOwnProperty.call(row, key)) ||
      typeof row.merchantId !== 'string' || !same(row.merchantId, scope.merchantId) ||
      typeof row.storeId !== 'string' || !same(row.storeId, scope.storeId) ||
      typeof row.categoryId !== 'string' || !same(row.categoryId, categoryId) ||
      typeof row.expectedVersion !== 'string' || !/^(0|[1-9][0-9]{0,11})$/.test(row.expectedVersion) ||
      String(Number(row.expectedVersion)) !== row.expectedVersion ||
      row.status !== 'REVIEW_ONLY_UNVERIFIED') {
    throw new Error('Category review readiness mismatch');
  }
  return row.expectedVersion;
}

/** No auto requests or reset; an independent exact GET is required after POST. */
export default function InternalCategoryReviewSubmissionPanel({
  palette, baseUrl, session, merchantId, storeId, category, runtime,
}: Props) {
  const admittedNow = admitted(session, merchantId, storeId, runtime);
  // Snapshot scalar fields separately, even if a caller mutates a session or row
  // in place. Every field used in the memo is an explicit dependency.
  const {context, accessToken: bearer, accessTokenExpiresAt: expiry, user: {id: actorId}} = session;
  const scope = useMemo<Scope>(() => ({
    baseUrl, session, context, bearer, expiry, actorId, merchantId, storeId, runtime,
    admitted: admittedNow,
  }), [baseUrl, session, context, bearer, expiry, actorId, merchantId, storeId, runtime, admittedNow]);
  const categoryId = category?.id;
  const categoryMerchantId = category?.merchantId;
  const originStoreId = category?.originStoreId;
  const status = category?.status;
  const code = category?.code;
  const displayName = category?.displayName;
  const selection = useMemo<Selection>(() => ({
    scope, source: category,
    category: categoryId === undefined || categoryMerchantId === undefined ||
      originStoreId === undefined || status === undefined || code === undefined ||
      displayName === undefined ? null : {
        id: categoryId, merchantId: categoryMerchantId, originStoreId, status, code, displayName,
      },
  }), [scope, category, categoryId, categoryMerchantId, originStoreId, status, code, displayName]);
  const live = useRef(selection);
  live.current = selection;
  const mounted = useRef(false);
  const foreground = useRef(AppState.currentState === 'active');
  const generation = useRef(0);
  const invalidate = useCallback(() => {generation.current++;}, []);
  const operation = useRef<Operation | null>(null);
  const [frame, setFrame] = useState<Frame>(() => ({selection}));
  const frameRef = useRef(frame);
  const publish = useCallback((next: Frame) => {
    frameRef.current = next;
    setFrame(next);
  }, []);
  const coordinator = useMemo(() => createCategoryReviewSubmission({
    journal: scope.runtime.journal,
    clientForOrigin: origin => createPosApiClient({baseUrl: origin, timeoutMs: 8000}),
    isCurrent: () => {
      const active = operation.current;
      return active !== null && active.selection.scope === scope &&
        live.current === active.selection && active.generation === generation.current &&
        mounted.current && foreground.current && AppState.currentState === 'active' && allowed(scope) &&
        (!active.requiresCategory || selected(active.selection));
    },
  }), [scope]);

  useEffect(() => {
    mounted.current = true;
    foreground.current = AppState.currentState === 'active';
    const subscription = AppState.addEventListener('change', state => {
      invalidate();
      foreground.current = state === 'active';
      // Do not clear the operation lock while an uncertain native/network call is in flight.
      publish({selection: live.current});
    });
    return () => {
      mounted.current = false;
      invalidate();
      subscription.remove();
    };
  }, [invalidate, publish]);
  useEffect(() => {
    invalidate();
    publish({selection});
  }, [selection, invalidate, publish]);

  const visible: Frame = frame.selection === selection ? frame : {selection};
  const busy = operation.current !== null;
  const blocked = coordinator.isBlocked();
  const eligible = allowed(scope);
  const hasCategory = selected(selection);
  const canAct = () => mounted.current && foreground.current &&
    AppState.currentState === 'active' && live.current === selection &&
    frameRef.current === visible && !busy && operation.current === null && allowed(scope);

  function begin(requiresCategory: boolean): Operation | null {
    if (!canAct()) return null;
    const active = {selection, generation: generation.current, requiresCategory};
    operation.current = active;
    publish({selection});
    return active;
  }
  function finish(active: Operation, result: Frame) {
    if (operation.current !== active) return;
    const current = mounted.current && foreground.current && AppState.currentState === 'active' &&
      live.current === active.selection && generation.current === active.generation && allowed(scope) &&
      (!active.requiresCategory || selected(active.selection));
    operation.current = null;
    if (current) publish(result);
    else if (mounted.current) publish({...frameRef.current});
  }
  async function preview() {
    if (!hasCategory || !selected(selection) || coordinator.isBlocked()) return;
    const active = begin(true);
    if (!active) return;
    let result: Frame;
    try {
      const categoryId = selection.category!.id;
      const response = await runtime.readReadiness({
        baseUrl: scope.baseUrl, accessToken: scope.bearer,
        merchantId: scope.merchantId, storeId: scope.storeId, categoryId,
      });
      if (!selected(selection)) throw new Error('Category selection changed');
      result = {selection, version: readinessVersion(response, scope, categoryId)};
    } catch (error) {
      result = {selection, kind: 'error', message: error instanceof PosApiFailure &&
        error.kind === 'FORBIDDEN' ?
        'Bu öneriyi inceleme yetkin yok. Kendi önerini inceleyemezsin.' :
        'İnceleme yetkisi veya sürümü doğrulanamadı. Yeniden kontrol et.'};
    }
    finish(active, result);
  }
  function choose(decision: Decision) {
    if (!canAct() || !selected(selection) || visible.version === undefined || coordinator.isBlocked()) return;
    publish({selection, version: visible.version, decision});
  }
  function confirm() {
    if (!canAct() || !selected(selection) || visible.version === undefined ||
        !visible.decision || coordinator.isBlocked()) return;
    publish({...visible, confirmed: true});
  }
  async function submit() {
    if (!selected(selection) || visible.version === undefined || !visible.decision ||
        visible.confirmed !== true || coordinator.isBlocked()) return;
    const target: CategoryReviewTarget = {categoryId: selection.category!.id,
      expectedVersion: visible.version, decision: visible.decision};
    const active = begin(true);
    if (!active) return;
    let result: Frame;
    try {
      await coordinator.submit({baseUrl: scope.baseUrl, session: scope.session,
        merchantId: scope.merchantId, storeId: scope.storeId, target, confirmed: true});
      result = {selection, kind: 'sent',
        message: 'İnceleme kaydı alındı. Yerel kayıt korunuyor; ayrıca sunucuda doğrula.'};
    } catch {
      result = {selection, kind: 'error', message: coordinator.isBlocked() ?
        'İşlem sonucu belirsiz. Yeniden gönderme; cihazdaki kaydı doğrula.' :
        'İnceleme başlatılamadı. Yetki ve sürümü yeniden kontrol et.'};
    }
    finish(active, result);
  }
  async function recover() {
    const active = begin(false);
    if (!active) return;
    let result: Frame;
    try {
      const evidence: InternalCategoryReviewEvidence | null = await coordinator.recover({
        baseUrl: scope.baseUrl, session: scope.session, merchantId: scope.merchantId, storeId: scope.storeId,
      });
      result = evidence ? {selection, kind: 'observed', message:
        'Önceki ONAYSIZ inceleme doğrulandı. Kategori: ' + evidence.categoryId +
        ' · Sürüm ' + evidence.version + ' · ' + decisionLabels[evidence.decision]} :
        {selection, kind: 'empty', message: 'Bu oturum ve mağaza kapsamında bekleyen yerel inceleme bulunamadı.'};
    } catch {
      result = {selection, kind: 'error',
        message: 'Kayıt doğrulanamadı. Yerel kayıt korunur; yeniden gönderim yapılmaz.'};
    }
    finish(active, result);
  }

  if (!eligible) return null;
  const s = StyleSheet.create({
    card: {backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1,
      borderRadius: 12, padding: space.md, marginTop: space.md},
    heading: {color: palette.ink, fontWeight: '800', fontSize: 16},
    hint: {color: palette.muted, fontSize: 14, lineHeight: 21, marginTop: space.sm},
    button: {backgroundColor: palette.surfaceAlt, borderColor: palette.border, borderWidth: 1,
      borderRadius: 10, minHeight: layoutTokens.minTouchTarget, justifyContent: 'center',
      alignItems: 'center', padding: space.md, marginTop: space.sm},
    selected: {borderColor: palette.accent, backgroundColor: palette.accentSoft},
    disabled: {opacity: 0.45},
    label: {color: palette.ink, fontWeight: '700', fontSize: 15},
    notice: {color: palette.caution, fontSize: 14, lineHeight: 21, marginTop: space.md},
  });
  const unavailable = busy || !foreground.current || AppState.currentState !== 'active';
  function button(id: string, label: string, action: () => void, disabled: boolean, chosen = false) {
    return <Pressable key={id} testID={'category-review-operator-' + id}
      accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{disabled, selected: chosen}} disabled={disabled}
      style={[s.button, chosen && s.selected, disabled && s.disabled]}
      onPress={() => {if (!disabled) action();}}><Text style={s.label}>{label}</Text></Pressable>;
  }
  return <View testID="category-review-operator-panel" style={s.card}>
    <Text style={s.heading}>Kategori incelemesi (ONAYSIZ)</Text>
    <Text style={s.hint}>Yalnızca inceleme tavsiyesi kaydedilir. Kategori, satış, fiyat, KDV veya stok onaylanmaz.</Text>
    {hasCategory ? <>
      <Text style={s.label}>{selection.category!.displayName} · {selection.category!.code}</Text>
      {button('preview', 'İnceleme yetkisini ve sürümü kontrol et', () => {void preview();}, unavailable || blocked)}
      {visible.version !== undefined && !blocked ? <>
        <Text testID="category-review-operator-version" style={s.hint}>Mevcut sürüm: {visible.version}</Text>
        {button('revision', decisionLabels.NEEDS_REVISION, () => choose('NEEDS_REVISION'), unavailable,
          visible.decision === 'NEEDS_REVISION')}
        {button('verification', decisionLabels.READY_FOR_FURTHER_VERIFICATION,
          () => choose('READY_FOR_FURTHER_VERIFICATION'), unavailable,
          visible.decision === 'READY_FOR_FURTHER_VERIFICATION')}
        {button('confirm', 'ONAYSIZ inceleme kararını doğrula', confirm, unavailable || !visible.decision)}
        {visible.confirmed && visible.decision ? <Text style={s.notice}>
          {decisionLabels[visible.decision]} · Sürüm {visible.version}. Yalnızca inceleme kaydı oluşturulur.
        </Text> : null}
        {button('send', 'İnceleme kaydını gönder', () => {void submit();}, unavailable || !visible.confirmed)}
        {button('cancel', 'Önizlemeden vazgeç', () => {
          if (canAct()) publish({selection});
        }, unavailable)}
      </> : null}
    </> : <Text style={s.hint}>Yeni inceleme için bir kategori seç.</Text>}
    {blocked ? <Text testID="category-review-operator-blocked" style={s.notice}>
      Bekleyen işlem doğrulanmadan yeni inceleme gönderilemez.
    </Text> : null}
    {button('recover', 'Cihazdaki önceki incelemeyi doğrula', () => {void recover();}, unavailable)}
    {busy ? <Text accessibilityLiveRegion="polite" style={s.hint}>İşlem sürüyor…</Text> : null}
    {visible.message ? <Text testID={'category-review-operator-' + visible.kind}
      accessibilityLiveRegion="polite" style={s.notice}>{visible.message}</Text> : null}
  </View>;
}
