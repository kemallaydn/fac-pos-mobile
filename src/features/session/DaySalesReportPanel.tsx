import React, {useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {createPosApiClient, PosApiFailure, type DaySalesRefundReport} from '../../infrastructure/http/PosApiClient';
import {canReviewStore} from './ReconciliationReviewPanel';
import type {PosSessionSnapshot} from './posSessionModel';

type Props=Readonly<{palette:PosPalette; baseUrl:string; session:PosSessionSnapshot;
  merchantId:string; storeId:string}>;

/** Exact string rendering; never coerce 64-bit minor amounts to floating point. */
export function formatReportMinor(minor:string, digits:number):string {
  const padded=minor.padStart(digits+1,'0');
  const whole=digits===0?padded:padded.slice(0,-digits);
  const grouped=whole.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
  return digits===0?grouped:grouped+','+padded.slice(-digits);
}
const today=()=>new Date(Date.now()+3*3600000).toISOString().slice(0,10);

export default function DaySalesReportPanel({palette,baseUrl,session,merchantId,storeId}:Props) {
  const [day,setDay]=useState(today);
  const [report,setReport]=useState<DaySalesRefundReport|null>(null);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const generation=useRef(0);
  const pending=useRef(false);
  const authorized=()=>canReviewStore(session,merchantId,storeId);

  useEffect(()=>{
    const sub=AppState.addEventListener('change',state=>{
      if(state==='active')return;
      generation.current++;
      pending.current=false;
      setReport(null);setBusy(false);setNotice('');
    });
    const invalidate=()=>{generation.current++;};
    return ()=>{invalidate();sub.remove();};
  },[]);
  useEffect(()=>{
    generation.current++;
    pending.current=false;
    setReport(null);setBusy(false);setNotice('');
  },[session.accessToken,session.accessTokenExpiresAt,session.user.id,session.context,merchantId,storeId,baseUrl]);

  function changeDay(next:string) {
    generation.current++;
    pending.current=false;
    setDay(next);setReport(null);setBusy(false);setNotice('');
  }
  async function load() {
    if(pending.current || !authorized())return;
    const token=++generation.current;
    pending.current=true;
    setReport(null);setNotice('');setBusy(true);
    try {
      const result=await createPosApiClient({baseUrl:baseUrl.trim(),timeoutMs:20000})
        .daySalesRefundReport({accessToken:session.accessToken,merchantId,storeId,day});
      if(token!==generation.current || !authorized())return;
      setReport(result);
    } catch(error) {
      if(token!==generation.current)return;
      setNotice(error instanceof PosApiFailure && error.kind==='FORBIDDEN'
        ? 'Satış raporu kapalı veya mağaza yetkin yok.'
        : error instanceof PosApiFailure && error.kind==='CONFIGURATION'
          ? 'Tarihi YYYY-AA-GG biçiminde gir.'
          : error instanceof PosApiFailure && error.kind==='UNAUTHORIZED'
            ? 'Oturum doğrulanamadı. Tekrar giriş yap.'
            : 'Rapor doğrulanamadı. Eksik toplam gösterilmiyor.');
    } finally {
      if(token===generation.current){pending.current=false;setBusy(false);}
    }
  }
  const s=StyleSheet.create({
    card:{backgroundColor:palette.surface,borderColor:palette.border,borderWidth:1,
      borderRadius:16,padding:space.lg,marginTop:space.lg},
    title:{color:palette.ink,fontSize:18,fontWeight:'800'},
    hint:{color:palette.muted,fontSize:14,lineHeight:21,marginTop:space.sm},
    line:{color:palette.ink,fontSize:15,lineHeight:24},
    group:{borderTopWidth:1,borderTopColor:palette.border,paddingVertical:space.md},
    control:{minHeight:layoutTokens.minTouchTarget,borderWidth:1,borderColor:palette.border,
      backgroundColor:palette.surfaceAlt,justifyContent:'center',borderRadius:10,
      paddingHorizontal:space.md,marginTop:space.md},
    input:{color:palette.ink,fontSize:16},
    buttonText:{color:palette.ink,fontWeight:'700'},
    warning:{color:palette.caution,marginTop:space.sm,lineHeight:21},
  });
  if(!authorized())return null;
  return <View style={s.card} testID="day-sales-report-panel">
    <Text style={s.title}>Günlük satış özeti</Text>
    <Text style={s.hint}>Orijinal satışın rezervasyon günü · İstanbul · Son 90 gün. İadeler satış gününe göre gösterilir; iade günü cirosu, mali kapanış veya banka mutabakatı değildir.</Text>
    <TextInput style={[s.control,s.input]} value={day} onChangeText={changeDay}
      testID="day-sales-date" accessibilityLabel="Rapor tarihi, yıl ay gün" autoCorrect={false}
      autoCapitalize="none" maxLength={10} placeholder="YYYY-AA-GG" placeholderTextColor={palette.muted}/>
    <Pressable testID="day-sales-load" accessibilityRole="button" disabled={busy}
      accessibilityState={{disabled:busy}} style={s.control} onPress={()=>{void load();}}>
      <Text style={s.buttonText}>{busy?'Yükleniyor…':'Raporu getir'}</Text>
    </Pressable>
    {report?<View testID="day-sales-result">
      <Text style={s.hint}>{'Rapor günü: '+report.sales.day+' · Veri zamanı: '+report.sales.asOf}</Text>
      <Text style={s.warning}>{'Parasal toplamlara dahil edilmeyen rezervasyon: '+report.sales.unboundReservationCount}</Text>
      {!report.sales.currencies.length?<Text style={s.hint}>Teklife bağlı kayıt yok. Bu durum gerçek tahsilatın sıfır olduğunu kanıtlamaz.</Text>:null}
      {report.sales.currencies.map(row=>{
        const money=(value:string)=>formatReportMinor(value,row.minorDigits)+' '+row.currency;
        const refund=report.refunds.find(f=>f.currency===row.currency && f.minorDigits===row.minorDigits)!;
        return <View key={row.currency+':'+row.minorDigits} style={s.group}>
          <Text style={s.title}>{'Tamamlanan brüt: '+money(row.completedGrossMinor)}</Text>
          <Text style={s.line}>{'Net: '+money(row.completedNetMinor)}</Text>
          <Text style={s.line}>{'KDV: '+money(row.completedTaxMinor)}</Text>
          <Text style={s.line}>{'Nakit: '+money(row.completedCashMinor)}</Text>
          <Text style={s.line}>{'Kart: '+money(row.completedCardMinor)}</Text>
          <Text style={s.line}>{'Doğrulanmış iade: '+money(refund.confirmedRefundMinor)}</Text>
          <Text style={s.line}>{'Nakit iade: '+money(refund.refundedCashMinor)}</Text>
          <Text style={s.line}>{'Kart iade: '+money(refund.refundedCardMinor)}</Text>
          <Text style={s.title} testID="day-sales-retained">{'İade sonrası kalan: '+money(refund.retainedCompletedMinor)}</Text>
          <Text style={s.warning}>{'Belirsiz/bekleyen iade (düşülmedi): '+money(refund.unresolvedRefundRequestedMinor)}</Text>
          <Text style={s.hint}>{'İade incelemesi gereken satış: '+refund.refundReviewSaleCount}</Text>
          <Text style={s.hint}>{'Tamamlanan toplamı dışında doğrulanmış iade: '+money(refund.excludedConfirmedRefundMinor)}</Text>
          <Text style={s.hint}>{'Tamamlanan toplamı dışında belirsiz iade: '+money(refund.excludedUnresolvedRefundMinor)}</Text>
          <Text style={s.hint}>{'Tamamlanan toplamı dışında inceleme: '+refund.excludedReviewSaleCount}</Text>
          <Text style={s.line}>{'Tamamlanan: '+row.completedCount+' · Bekleyen: '+row.pendingCount+' · Mutabakat: '+row.reconciliationCount}</Text>
          <Text style={s.hint}>{'Bekleyen doğrulanmış: '+money(row.pendingConfirmedMinor)}</Text>
          <Text style={s.hint}>{'Mutabakat doğrulanmış: '+money(row.reconciliationConfirmedMinor)}</Text>
          <Text style={s.warning}>{'Belirsiz/bekleyen talep tutarı (tahsilat değil): '+money(row.unresolvedRequestedMinor)}</Text>
        </View>;
      })}
    </View>:null}
    {notice?<Text style={s.warning} testID="day-sales-notice" accessibilityLiveRegion="polite">{notice}</Text>:null}
  </View>;
}
