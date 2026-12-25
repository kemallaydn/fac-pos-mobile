import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {createPosApiClient, PosApiFailure, type DaySalesRefundReport, type DaySalesCashReport} from '../../infrastructure/http/PosApiClient';
import {readSaleRecovery} from '../../infrastructure/sqlite/SaleRecoveryRead';
import DayCloseChecklist,{type DayCloseLocalState} from './DayCloseChecklist';
import {assessDayClose,type DayCloseAssessment} from './dayCloseAssessment';
import {canReviewStore} from './ReconciliationReviewPanel';
import type {PosSessionSnapshot} from './posSessionModel';

type Props=Readonly<{palette:PosPalette; baseUrl:string; session:PosSessionSnapshot;
  merchantId:string; storeId:string}>;
type RequestIdentity=Readonly<{
  token:number;baseUrl:string;session:PosSessionSnapshot;accessToken:string;expiresAt:string;actorId:string;
  context:PosSessionSnapshot['context'];merchantId:string;storeId:string;day:string;
}>;

/** Exact string rendering; never coerce 64-bit minor amounts to floating point. */
export function formatReportMinor(minor:string, digits:number):string {
  const padded=minor.padStart(digits+1,'0');
  const whole=digits===0?padded:padded.slice(0,-digits);
  const grouped=whole.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
  return digits===0?grouped:grouped+','+padded.slice(-digits);
}
const istanbulDay=(daysAgo=0)=>new Date(Date.now()+3*3600000-daysAgo*86400000).toISOString().slice(0,10);

export default function DaySalesReportPanel({palette,baseUrl,session,merchantId,storeId}:Props) {
  const [day,setDay]=useState(()=>istanbulDay());
  const [storedReport,setReport]=useState<DaySalesRefundReport|null>(null);
  const [cashReport,setCashReport]=useState<DaySalesCashReport|null>(null);
  const [assessment,setAssessment]=useState<DayCloseAssessment|null>(null);
  const [localState,setLocalState]=useState<DayCloseLocalState>('UNAVAILABLE');
  const [foreground,setForeground]=useState(AppState.currentState==='active');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const generation=useRef(0);
  const [renderedGeneration,setRenderedGeneration]=useState(0);
  const pending=useRef(false);
  const foregroundRef=useRef(foreground);
  const localGeneration=useRef(0);
  const localTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const loadedIdentity=useRef<RequestIdentity|null>(null);
  const live=useRef({baseUrl,session,merchantId,storeId,day});
  live.current={baseUrl,session,merchantId,storeId,day};
  const authorized=()=>canReviewStore(session,merchantId,storeId);
  const cancelLocal=useCallback(()=>{
    localGeneration.current++;
    if(localTimer.current!==null){clearTimeout(localTimer.current);localTimer.current=null;}
  },[]);
  const invalidate=useCallback(()=>{
    setRenderedGeneration(++generation.current);
    pending.current=false;loadedIdentity.current=null;cancelLocal();
    setReport(null);setCashReport(null);setAssessment(null);setLocalState('UNAVAILABLE');setBusy(false);setNotice('');
  },[cancelLocal]);

  useEffect(()=>{
    const sub=AppState.addEventListener('change',state=>{
      foregroundRef.current=state==='active';setForeground(foregroundRef.current);
      if(!foregroundRef.current)invalidate();
    });
    const dispose=()=>{generation.current++;pending.current=false;cancelLocal();};
    return ()=>{dispose();sub.remove();};
  },[cancelLocal,invalidate]);
  useEffect(()=>{
    invalidate();
  },[invalidate,session,session.accessToken,session.accessTokenExpiresAt,session.user.id,session.context,merchantId,storeId,baseUrl]);

  function changeDay(next:string) {
    if(!isCurrent(renderedRequest)||next===day)return;
    invalidate();setDay(next);
  }
  function isCurrent(request:RequestIdentity):boolean{
    const now=live.current;
    return request.token===generation.current&&foregroundRef.current&&AppState.currentState==='active'&&
      now.baseUrl===request.baseUrl&&now.session===request.session&&now.session.accessToken===request.accessToken&&
      now.session.accessTokenExpiresAt===request.expiresAt&&now.session.user.id===request.actorId&&
      now.session.context===request.context&&now.merchantId===request.merchantId&&now.storeId===request.storeId&&
      now.day===request.day&&canReviewStore(now.session,now.merchantId,now.storeId);
  }
  function readLocal(request:RequestIdentity){
    const token=++localGeneration.current;
    const finish=(value:unknown)=>{
      if(token!==localGeneration.current)return;
      cancelLocal();
      if(isCurrent(request))setLocalState(value==='EMPTY'||value==='BLOCKED'?value:'UNAVAILABLE');
    };
    // This read never holds the report's loading lock; a silent bridge stays unknown after five seconds.
    localTimer.current=setTimeout(()=>finish('UNAVAILABLE'),5000);
    try{readSaleRecovery().then(finish,()=>finish('UNAVAILABLE'));}
    catch{finish('UNAVAILABLE');}
  }
  const renderedRequest:RequestIdentity={token:renderedGeneration,baseUrl,session,
    accessToken:session.accessToken,expiresAt:session.accessTokenExpiresAt,actorId:session.user.id,
    context:session.context,merchantId,storeId,day};
  async function load(withCash=false) {
    // Admission is bound to the render that offered this enabled action.
    // An old native callback must not start a read or clear a newer report.
    if(busy||!foreground||pending.current||!isCurrent(renderedRequest))return;
    const token=++generation.current;
    const request:RequestIdentity={...renderedRequest,token};
    setRenderedGeneration(token);
    cancelLocal();loadedIdentity.current=null;
    pending.current=true;
    setReport(null);setCashReport(null);setAssessment(null);setLocalState('UNAVAILABLE');setNotice('');setBusy(true);
    try {
      const client=createPosApiClient({baseUrl:baseUrl.trim(),timeoutMs:20000});
      const query={accessToken:request.accessToken,merchantId:request.merchantId,storeId:request.storeId,day:request.day};
      const detail=withCash?await client.daySalesCashReport(query):null;
      const result=detail?{sales:detail.sales,refunds:detail.refunds}:await client.daySalesRefundReport(query);
      if(!isCurrent(request))return;
      const review=assessDayClose(result);
      if(result.sales.merchantId.toLowerCase()!==merchantId.toLowerCase()||
        result.sales.storeId.toLowerCase()!==storeId.toLowerCase()||result.sales.day!==request.day)
        throw new PosApiFailure('INVALID_RESPONSE');
      loadedIdentity.current=request;
      setReport(result);setCashReport(detail);setAssessment(review);setLocalState('CHECKING');
      readLocal(request);
    } catch(error) {
      if(!isCurrent(request))return;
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
  const report=storedReport&&loadedIdentity.current&&isCurrent(loadedIdentity.current)?storedReport:null;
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
    quickDates:{flexDirection:'row',flexWrap:'wrap',gap:space.sm},
    quickDate:{flexGrow:1,minWidth:110,alignItems:'center'},
    buttonText:{color:palette.ink,fontWeight:'700'},
    warning:{color:palette.caution,marginTop:space.sm,lineHeight:21},
  });
  if(!authorized())return null;
  return <View style={s.card} testID="day-sales-report-panel">
    <Text style={s.title}>Günlük satış özeti</Text>
    <Text style={s.hint}>Orijinal satışın rezervasyon günü · İstanbul · Son 90 gün. İadeler satış gününe göre gösterilir; iade günü cirosu, mali kapanış veya banka mutabakatı değildir.</Text>
    <View style={s.quickDates}>
      {([['today','Bugün',0],['yesterday','Dün',1]] as const).map(([key,label,daysAgo])=>
        <Pressable key={key} testID={'day-sales-'+key} accessibilityRole="button"
          accessibilityLabel={label+' rapor tarihini seç'} disabled={!foreground}
          accessibilityState={{disabled:!foreground}} style={[s.control,s.quickDate]}
          onPress={()=>changeDay(istanbulDay(daysAgo))}>
          <Text style={s.buttonText}>{label}</Text>
        </Pressable>)}
    </View>
    <TextInput style={[s.control,s.input]} value={day} onChangeText={changeDay}
      testID="day-sales-date" accessibilityLabel="Rapor tarihi, yıl ay gün" autoCorrect={false}
      autoCapitalize="none" maxLength={10} placeholder="YYYY-AA-GG" placeholderTextColor={palette.muted}/>
    <Pressable testID="day-sales-load" accessibilityRole="button" disabled={busy||!foreground}
      accessibilityState={{disabled:busy||!foreground}} style={s.control} onPress={()=>{load();}}>
      <Text style={s.buttonText}>{busy?'Yükleniyor…':'Raporu getir'}</Text>
    </Pressable>
    <Pressable testID="day-sales-cash-load" accessibilityRole="button" disabled={busy||!foreground}
      accessibilityState={{disabled:busy||!foreground}} style={s.control} onPress={()=>{load(true);}}>
      <Text style={s.buttonText}>Nakit detaylı raporu getir</Text>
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
          {cashReport?<View testID="day-sales-cash-detail">
            <Text style={s.hint}>Kayıtlı nakit hareketleri · İade ve kasa bakiyesi değildir.</Text>
            {cashReport.cashFunding.filter(f=>f.currency===row.currency&&f.minorDigits===row.minorDigits).length===0
              ?<Text style={s.hint}>Bu kayıt grubunda doğrulanmış nakit detayı yok.</Text>:null}
            {cashReport.cashFunding.filter(f=>f.currency===row.currency&&f.minorDigits===row.minorDigits).map(f=>
              <View key={f.bucket} style={s.group}>
                <Text style={s.title}>{f.bucket==='COMPLETED'?'Tamamlanan nakit':
                  f.bucket==='PENDING'?'Bekleyen satış nakdi':'Mutabakat gereken satış nakdi'}</Text>
                <Text style={s.line}>{'Kayıtlı alınan: '+money(f.recordedReceivedMinor)}</Text>
                <Text style={s.line}>{'Kayıtlı uygulanan: '+money(f.recordedAppliedMinor)}</Text>
                <Text style={s.line}>{'Kayıtlı para üstü: '+money(f.recordedChangeMinor)}</Text>
                <Text style={s.hint}>{'Detaylı işlem: '+f.recordedCount}</Text>
                {!f.detailComplete?<Text testID="day-sales-cash-missing" style={s.warning}>
                  {'Detayı eksik işlem: '+f.missingCount+' · Uygulanan: '+money(f.missingAppliedMinor)+
                    ' · Alınan ve para üstü bilinmiyor.'}</Text>:null}
              </View>)}
          </View>:null}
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
      {assessment?<DayCloseChecklist palette={palette} assessment={assessment} localState={localState}
        formatMinor={formatReportMinor}/>:null}
    </View>:null}
    {notice?<Text style={s.warning} testID="day-sales-notice" accessibilityLiveRegion="polite">{notice}</Text>:null}
  </View>;
}
