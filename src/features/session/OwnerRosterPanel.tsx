import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type OperatorRosterEntry,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from './posSessionModel';

type Props = Readonly<{
  palette: PosPalette;
  baseUrl: string;
  session: PosSessionSnapshot;
  merchantId: string;
  storeId: string;
}>;

/**
 * OWNER-only, voluntary read-only roster fetch. No invitation, grant,
 * terminal activation or financial action. No disk caching or analytics.
 */
export default function OwnerRosterPanel({
  palette, baseUrl, session, merchantId, storeId,
}: Props) {
  const [operators, setOperators] = useState<readonly OperatorRosterEntry[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'OWNER' | 'MANAGER' | 'CASHIER' | 'AUDITOR'>('ALL');
  const generation = useRef(0);
  const pending = useRef(false);
  const s = StyleSheet.create({
    card: {backgroundColor: palette.surface, borderColor: palette.border,
      borderWidth: 1, borderRadius: 16, padding: space.lg, marginTop: space.lg},
    title: {color: palette.ink, fontWeight: '800', fontSize: 18},
    hint: {color: palette.muted, marginTop: space.sm, fontSize: 14, lineHeight: 21},
    row: {borderTopWidth: 1, borderTopColor: palette.border,
      paddingVertical: space.md, marginTop: space.sm},
    name: {color: palette.ink, fontSize: 16, fontWeight: '700'},
    button: {minHeight: layoutTokens.minTouchTarget, backgroundColor: palette.surfaceAlt,
      borderWidth: 1, borderColor: palette.border, borderRadius: 10,
      justifyContent: 'center', paddingHorizontal: space.md, marginTop: space.md},
    buttonText: {color: palette.ink, fontWeight: '700', fontSize: 15},
    disabled: {opacity: 0.45},
    warning: {color: palette.caution, marginTop: space.sm, lineHeight: 20},
    input: {minHeight: layoutTokens.minTouchTarget, borderRadius: 10,
      borderWidth: 1, borderColor: palette.border, color: palette.ink,
      backgroundColor: palette.canvas, paddingHorizontal: space.md, marginTop: space.md},
    filterRow: {flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md},
    filter: {minHeight: layoutTokens.minTouchTarget, borderRadius: 10,
      borderWidth: 1, borderColor: palette.border, paddingHorizontal: space.md,
      justifyContent: 'center', backgroundColor: palette.surfaceAlt},
    activeFilter: {borderColor: palette.accent, backgroundColor: palette.accentSoft},
  });

  const authorized = () => sessionHasValidScope(session) &&
    session.context.merchants.some(m =>
      m.id === merchantId && m.role === 'OWNER' &&
      m.stores.some(store => store.id === storeId));

  useEffect(() => () => {generation.current++;}, []);
  useEffect(() => {
    // Owner staff identities are on-screen only: never keep them in a
    // backgrounded app or reuse an in-flight page after an app switch.
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') return;
      generation.current++;
      pending.current = false;
      setOperators([]);
      setNext(null);
      setLoaded(false);
      setBusy(false);
      setNotice('');
      setSearch('');
      setRoleFilter('ALL');
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    // Authentication/host/tenant change invalidates all cached staff metadata.
    generation.current++;
    pending.current = false;
    setOperators([]);
    setNext(null);
    setLoaded(false);
    setBusy(false);
    setNotice('');
    setSearch('');
    setRoleFilter('ALL');
  }, [session.accessToken, session.user.id, session.accessTokenExpiresAt,
      session.context, baseUrl, merchantId, storeId]);

  const describe = (error: unknown) => {
    if (error instanceof PosApiFailure) {
      if (error.kind === 'UNAUTHORIZED') return 'Oturum süresi doldu. Tekrar giriş yap.';
      if (error.kind === 'FORBIDDEN') return 'Personel listesine yalnızca yetkili işletme sahibi erişebilir.';
      if (error.kind === 'TIMEOUT' || error.kind === 'NETWORK_UNAVAILABLE') {
        return 'Personel listesi alınamadı. Yeniden yükle.';
      }
      if (error.kind === 'INVALID_RESPONSE') return 'Sunucu personel listesi doğrulanamadı.';
    }
    return 'Personel listesi açılamadı.';
  };

  async function load(more: boolean) {
    if (!authorized() || pending.current || (more && (!loaded || !next))) return;
    const cursor = more ? next : null;
    const token = ++generation.current;
    pending.current = true;
    setBusy(true);
    setNotice('');
    if (!more) {
      setOperators([]);
      setNext(null);
      setLoaded(false);
    }
    try {
      const roster = await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .ownerOperatorRoster({
          accessToken: session.accessToken, merchantId, limit: 20,
          ...(cursor ? {afterUserId: cursor} : {}),
        });
      if (token !== generation.current || !authorized()) return;
      const combined = more ? [...operators, ...roster.operators] : [...roster.operators];
      if (new Set(combined.map(entry => entry.userId.toLowerCase())).size !== combined.length) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      setOperators(combined);
      setNext(roster.nextAfterUserId);
      setLoaded(true);
      if (!combined.length) setNotice('Bu işletme için aktif üyelik bulunamadı.');
    } catch (error) {
      if (token === generation.current) {
        // Authorization revocation OR malformed server output means all
        // cached records and the cursor are untrusted, even after page 1.
        // Pure network loss retains already verified page data for retry.
        const unsafe = error instanceof PosApiFailure &&
          (error.kind === 'UNAUTHORIZED' || error.kind === 'FORBIDDEN' ||
            error.kind === 'INVALID_RESPONSE');
        if (!more || unsafe) {
          setOperators([]);
          setLoaded(false);
          setNext(null);
        }
        if (unsafe) {
          setSearch('');
          setRoleFilter('ALL');
        }
        setNotice(describe(error));
      }
    } finally {
      if (token === generation.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  if (!authorized()) return null;

  // Presentation only; server authorization and cursor pagination are unchanged.
  // This filters only pages already fetched, never the entire merchant roster.
  const normalized = search.trim().slice(0, 80).toLocaleLowerCase('tr-TR');
  const visible = operators.filter(operator =>
    (roleFilter === 'ALL' || operator.role === roleFilter) &&
    (!normalized || operator.displayName.toLocaleLowerCase('tr-TR').includes(normalized)),
  );
  const permittedStores = session.context.merchants.find(m =>
    m.id === merchantId && m.role === 'OWNER')?.stores ?? [];

  return (
    <View testID="owner-roster-panel" style={s.card}>
      <Text style={s.title}>İşletme personeli</Text>
      <Text style={s.hint}>
        Yalnızca işletme sahibi, doğrulanmış mevcut üyelikleri ve mağaza
        atamalarını görebilir. Bu ekran yetki vermez.
      </Text>
      <Pressable testID="owner-roster-load" accessibilityRole="button"
        disabled={busy} accessibilityState={{disabled: busy}}
        onPress={() => {void load(false);}}
        style={[s.button, busy && s.disabled]}>
        <Text style={s.buttonText}>{busy ? 'Yükleniyor…' : 'Personeli görüntüle'}</Text>
      </Pressable>
      {loaded ? (
        <>
          <TextInput testID="owner-roster-search" accessibilityLabel="Yüklenen personelde isim ara"
            placeholder="Yüklenen personelde isim ara"
            placeholderTextColor={palette.muted}
            style={s.input} value={search} onChangeText={setSearch}
            maxLength={80} autoCorrect={false}/>
          <View style={s.filterRow} testID="owner-roster-role-filters">
            {(['ALL', 'OWNER', 'MANAGER', 'CASHIER', 'AUDITOR'] as const).map(role => (
              <Pressable key={role} testID={'owner-roster-filter-' + role}
                accessibilityRole="button"
                accessibilityState={{selected: role === roleFilter}}
                onPress={() => setRoleFilter(role)}
                style={[s.filter, role === roleFilter && s.activeFilter]}>
                <Text style={s.buttonText}>{role === 'ALL' ? 'Tümü' : role}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.hint} testID="owner-roster-filter-summary">
            {'Yüklenen: ' + operators.length + ' · Gösterilen: ' + visible.length}
            {'\n'}Filtre yalnızca yüklenen kayıtları kapsar.
          </Text>
        </>
      ) : null}
      {loaded ? visible.map(operator => (
        <View key={operator.userId} testID={'owner-roster-row-'+operator.userId} style={s.row}>
          <Text style={s.name}>{operator.displayName + ' · ' + operator.role}</Text>
          <Text style={s.hint}>
            {operator.posUserActive ? 'Aktif POS hesabı' : 'Devre dışı POS hesabı'}
          </Text>
          <Text style={s.hint}>
            {operator.allActiveStores
              ? 'Rol kapsamındaki tüm aktif mağazalar'
              : operator.assignedStoreIds.length + ' aktif mağazaya atanmış'}
            {!operator.allActiveStores ? ('\n' + operator.assignedStoreIds.map(id =>
              permittedStores.find(store => store.id.toLowerCase() === id.toLowerCase())?.name ??
              'Bilinmeyen mağaza').join(', ')) : ''}
          </Text>
        </View>
      )) : null}
      {loaded && next ? (
        <Pressable testID="owner-roster-more" accessibilityRole="button"
          disabled={busy} accessibilityState={{disabled: busy}}
          onPress={() => {void load(true);}}
          style={[s.button, busy && s.disabled]}>
          <Text style={s.buttonText}>Sonraki personel kayıtları</Text>
        </Pressable>
      ) : null}
      {notice ? <Text testID="owner-roster-notice"
        accessibilityLiveRegion="polite" style={s.warning}>{notice}</Text> : null}
    </View>
  );
}
