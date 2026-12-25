import React, {useCallback,useEffect, useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useForegroundReadGate} from '../terminal/useForegroundReadGate';
import {useTerminalScopeIdentity} from '../terminal/useTerminalScopeIdentity';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {
  createPosApiClient, PosApiFailure, type OwnerAuditAction, type OwnerAuditEntry,
} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope, type PosSessionSnapshot} from './posSessionModel';

type Props = Readonly<{
  palette: PosPalette;
  baseUrl: string;
  session: PosSessionSnapshot;
  merchantId: string;
  storeId: string;
}>;

const TITLES: Record<OwnerAuditAction, string> = {
  MEMBERSHIP_GRANTED: 'Personel üyeliği tanımlandı',
  MEMBERSHIP_ROLE_CHANGED: 'Personel rolü değişti',
  MEMBERSHIP_DEACTIVATED: 'Personel üyeliği devre dışı bırakıldı',
  OPERATOR_PROVISIONED: 'Operatör tanımlandı',
  STORE_ASSIGNED: 'Personel mağazaya atandı',
  TERMINAL_REGISTERED: 'Terminal kaydedildi',
  TERMINAL_SUSPENDED: 'Terminal askıya alındı',
  TERMINAL_REVOKED: 'Terminal iptal edildi',
  TERMINAL_ACTIVATED: 'Terminal etkinleştirildi',
  DEVICE_KEY_ADMITTED: 'Terminal cihaz anahtarı kabul edildi',
  DEVICE_KEY_REVOKED: 'Terminal cihaz anahtarı iptal edildi',
};

const isTerminal = (action: OwnerAuditAction) =>
  action.startsWith('TERMINAL_') || action.startsWith('DEVICE_KEY_');

/** No mutation, credential, PSP, TMS or financial flow is available here. */
export default function OwnerAuditHistoryPanel({
  palette, baseUrl, session, merchantId, storeId,
}: Props) {
  const [events, setEvents] = useState<readonly OwnerAuditEntry[]>([]);
  const [beforeAt, setBeforeAt] = useState<string | null>(null);
  const [beforeId, setBeforeId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [notice, setNotice] = useState('');
  const [kind, setKind] = useState<'ALL' | 'STAFF' | 'TERMINAL'>('ALL');
  const generation = useRef(0);
  const inFlight = useRef(false);
  const [revision,setRevision]=useState(0);
  const {scope,isCurrent:currentScope}=useTerminalScopeIdentity({session,baseUrl,merchantId,storeId});
  const [boundScope,setBoundScope]=useState(scope);
  const reset=useCallback(()=>{
    setRevision(++generation.current);inFlight.current=false;setEvents([]);
    setBeforeAt(null);setBeforeId(null);setLoaded(false);setBusy(false);setKind('ALL');setNotice('');
  },[]);
  const {current:inForeground,active:foreground}=useForegroundReadGate(reset);

  const s = StyleSheet.create({
    card: {backgroundColor: palette.surface, borderColor: palette.border,
      borderWidth: 1, borderRadius: 16, padding: space.lg, marginTop: space.lg},
    title: {color: palette.ink, fontWeight: '800', fontSize: 18},
    hint: {color: palette.muted, marginTop: space.sm, fontSize: 14, lineHeight: 21},
    entry: {borderTopWidth: 1, borderTopColor: palette.border,
      paddingTop: space.md, marginTop: space.md},
    entryTitle: {color: palette.ink, fontSize: 15, fontWeight: '700'},
    button: {minHeight: layoutTokens.minTouchTarget, backgroundColor: palette.surfaceAlt,
      borderWidth: 1, borderColor: palette.border, borderRadius: 10,
      justifyContent: 'center', paddingHorizontal: space.md, marginTop: space.md},
    buttonText: {color: palette.ink, fontWeight: '700', fontSize: 15},
    disabled: {opacity: 0.45},
    warning: {color: palette.caution, marginTop: space.sm, lineHeight: 20},
    filters: {flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md},
    filter: {borderColor: palette.border, borderWidth: 1, borderRadius: 10,
      backgroundColor: palette.surfaceAlt, paddingHorizontal: space.md,
      minHeight: layoutTokens.minTouchTarget, justifyContent: 'center'},
    selected: {borderColor: palette.accent, backgroundColor: palette.accentSoft},
  });
  const authorized = () => boundScope===scope&&currentScope()&&inForeground()&&sessionHasValidScope(session) &&
    session.context.merchants.some(m =>
      m.id === merchantId && m.role === 'OWNER' &&
      m.stores.some(store => store.id === storeId));

  useEffect(()=>{reset();setBoundScope(scope);},[scope,reset]);
  useEffect(() => () => {generation.current++;}, []);

  async function load(more: boolean) {
    if (!authorized() || busy || inFlight.current || revision!==generation.current ||
        (more && (!loaded || !beforeAt || !beforeId))) return;
    const cursorAt = more ? beforeAt : null;
    const cursorId = more ? beforeId : null;
    const requestId = ++generation.current;
    setRevision(requestId);
    inFlight.current = true;
    setBusy(true);
    setNotice('');
    if (!more) {
      setEvents([]);
      setBeforeAt(null);
      setBeforeId(null);
      setLoaded(false);
      setKind('ALL');
    }
    try {
      const page = await createPosApiClient({baseUrl: baseUrl.trim(), timeoutMs: 8000})
        .ownerAuditHistory({
          accessToken: session.accessToken, merchantId, limit: 20,
          ...(cursorAt && cursorId ? {beforeAt: cursorAt, beforeId: cursorId} : {}),
        });
      if (requestId !== generation.current || !authorized()) return;
      const updated = more ? [...events, ...page.events] : [...page.events];
      if (new Set(updated.map(row => row.eventId.toLowerCase())).size !== updated.length) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      setEvents(updated);
      setBeforeAt(page.nextBeforeAt);
      setBeforeId(page.nextBeforeId);
      setLoaded(true);
      if (!updated.length) setNotice('Bu işletmede gösterilebilecek işlem geçmişi yok.');
    } catch (error) {
      if (requestId === generation.current && authorized()) {
        // Revoked authority or malformed server history invalidates even
        // earlier pages. Plain network loss keeps verified rows for retry.
        const unsafe = error instanceof PosApiFailure &&
          (error.kind === 'UNAUTHORIZED' || error.kind === 'FORBIDDEN' ||
            error.kind === 'INVALID_RESPONSE');
        if (!more || unsafe) {
          setEvents([]);
          setBeforeAt(null);
          setBeforeId(null);
          setLoaded(false);
        }
        if (unsafe) setKind('ALL');
        const message = error instanceof PosApiFailure
          ? error.kind === 'FORBIDDEN'
            ? 'Denetim geçmişi için işletme sahibi yetkisi doğrulanamadı.'
            : error.kind === 'UNAUTHORIZED'
              ? 'Oturum geçersiz; tekrar giriş yap.'
              : 'İşlem geçmişi alınamadı veya doğrulanamadı.'
          : 'İşlem geçmişi alınamadı.';
        setNotice(message);
      }
    } finally {
      if (requestId === generation.current) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  }

  if (!foreground||!authorized()) return null;
  const filtered = events.filter(row =>
    kind === 'ALL' || (kind === 'TERMINAL' ? isTerminal(row.action) : !isTerminal(row.action)));
  const merchantStores = session.context.merchants.find(m => m.id === merchantId)?.stores ?? [];

  return (
    <View testID="owner-audit-panel" style={s.card}>
      <Text style={s.title}>İşletme işlem geçmişi</Text>
      <Text style={s.hint}>Personel ve terminal yetki işlemlerinin salt okunur kaydı.
        Para, ödeme ve gizli onay bilgileri gösterilmez.</Text>
      <Pressable testID="owner-audit-load" accessibilityRole="button"
        accessibilityState={{disabled: busy}} disabled={busy}
        onPress={() => {void load(false);}}
        style={[s.button, busy && s.disabled]}>
        <Text style={s.buttonText}>{busy ? 'Yükleniyor…' : 'İşlem geçmişini getir'}</Text>
      </Pressable>
      {loaded ? (
        <>
          <View testID="owner-audit-filter-row" style={s.filters}>
            {(['ALL', 'STAFF', 'TERMINAL'] as const).map(value => (
              <Pressable key={value} testID={'owner-audit-filter-'+value}
                accessibilityRole="button"
                accessibilityState={{selected: kind === value}}
                onPress={() => {if(authorized()&&revision===generation.current)setKind(value);}}
                style={[s.filter, kind === value && s.selected]}>
                <Text style={s.buttonText}>
                  {value === 'ALL' ? 'Tümü' : value === 'STAFF' ? 'Personel' : 'Terminal'}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text testID="owner-audit-summary" style={s.hint}>
            {'Yüklenen: ' + events.length + ' · Gösterilen: ' + filtered.length}
            {'\n'}Filtre yalnızca yüklenmiş geçmişi kapsar.
          </Text>
          {filtered.map(event => (
            <View key={event.eventId} testID={'owner-audit-row-'+event.eventId} style={s.entry}>
              <Text style={s.entryTitle}>{TITLES[event.action]}</Text>
              <Text style={s.hint}>{new Date(event.occurredAt).toLocaleString('tr-TR')}</Text>
              <Text style={s.hint}>
                {event.storeId
                  ? merchantStores.find(store => store.id.toLowerCase() === event.storeId?.toLowerCase())
                    ?.name ?? 'Mağaza bilgisi bulunamadı'
                  : 'İşletme genelinde'}
              </Text>
            </View>
          ))}
        </>
      ) : null}
      {loaded && beforeAt && beforeId ? (
        <Pressable testID="owner-audit-more" accessibilityRole="button"
          accessibilityState={{disabled: busy}} disabled={busy}
          onPress={() => {void load(true);}}
          style={[s.button, busy && s.disabled]}>
          <Text style={s.buttonText}>Daha eski kayıtları getir</Text>
        </Pressable>
      ) : null}
      {notice ? <Text testID="owner-audit-notice"
        accessibilityLiveRegion="polite" style={s.warning}>{notice}</Text> : null}
    </View>
  );
}
