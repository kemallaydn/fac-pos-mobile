import React,{useEffect,useMemo,useRef,useState} from 'react';
import {AppState,Pressable,StyleSheet,Text,View} from 'react-native';
import {layoutTokens,space,type PosPalette} from '../../design-system/posTheme';
import {createPosApiClient,type SaleRecoveryReviewEntry} from '../../infrastructure/http/PosApiClient';
import {getRuntimeHoldReviewJournal} from '../../infrastructure/sqlite/RuntimeHoldReviewJournal';
import type {PosSessionSnapshot} from '../session/posSessionModel';
import {canInspectHoldRecovery} from './inspectPendingHoldReview';
import {createNativeHoldReviewSubmission} from './createNativeHoldReviewSubmission';
import type {HoldReviewPreview} from './verifyHoldReviewPreview';

type Props=Readonly<{
  palette:PosPalette;baseUrl:string;session:PosSessionSnapshot;merchantId:string;storeId:string;
  preview:HoldReviewPreview|null;
  onPreviewConsumed:(preview:HoldReviewPreview)=>void;
}>;
type Scope=Readonly<{baseUrl:string;session:PosSessionSnapshot;merchantId:string;storeId:string}>;
type Operation=Readonly<{scope:Scope;generation:number;selection?:HoldReviewPreview}>;
type Result=Readonly<{kind:'SUBMITTED';requestId:string}>|
  Readonly<{kind:'OBSERVED';entry:SaleRecoveryReviewEntry}>|Readonly<{kind:'EMPTY'}>|null;
const labels:Record<SaleRecoveryReviewEntry['state'],string>={
  PENDING:'Bekliyor',EXPIRED:'Süresi doldu',HOLD_APPROVED:'Blokaj onaylandı',REJECTED:'Talep reddedildi',
};

/** One scoped coordinator handles both single-attempt submission and explicit GET recovery. */
export default function HoldReviewSubmissionPanel({palette,baseUrl,session,merchantId,storeId,
  preview,onPreviewConsumed}:Props){
  const scope=useMemo(()=>({baseUrl:baseUrl.trim(),session,merchantId,storeId}),
    [baseUrl,session,merchantId,storeId]);
  const liveScope=useRef<Scope|null>(scope);
  const livePreview=useRef(preview);
  liveScope.current=scope;
  livePreview.current=preview;
  const generation=useRef(0);
  const foreground=useRef(AppState.currentState==='active');
  const operation=useRef<Operation|null>(null);
  const confirmation=useRef<Readonly<{scope:Scope;preview:HoldReviewPreview;generation:number}>|null>(null);
  const [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [result,setResult]=useState<Result>(null);
  const [notice,setNotice]=useState('');
  const [blocked,setBlocked]=useState(false);

  const coordinator=useMemo(()=>createNativeHoldReviewSubmission({
    getNative:getRuntimeHoldReviewJournal,
    clientForOrigin:origin=>createPosApiClient({baseUrl:origin,timeoutMs:8000}),
    isCurrent:()=>{
      const active=operation.current;
      return active!==null&&active.scope===scope&&liveScope.current===scope&&
        active.generation===generation.current&&foreground.current&&AppState.currentState==='active'&&
        (active.selection===undefined||livePreview.current===active.selection)&&
        canInspectHoldRecovery(scope.session,scope.merchantId,scope.storeId);
    },
  }),[scope]);

  useEffect(()=>{
    liveScope.current=scope;
    const invalidate=()=>{generation.current++;confirmation.current=null;};
    invalidate();
    setConfirmed(false);setBusy(false);setResult(null);setNotice('');setBlocked(false);
    foreground.current=AppState.currentState==='active';
    const sub=AppState.addEventListener('change',next=>{
      foreground.current=next==='active';
      invalidate();
      setConfirmed(false);setResult(null);setNotice('');
      // An in-flight write keeps its lock until it settles; it cannot dispatch after resume.
      if(next==='active')setBlocked(coordinator.isBlocked());
    });
    return ()=>{
      invalidate();
      if(liveScope.current===scope)liveScope.current=null;
      sub.remove();
    };
  },[scope,coordinator]);
  useEffect(()=>{confirmation.current=null;setConfirmed(false);},[preview]);

  const allowed=canInspectHoldRecovery(session,merchantId,storeId)&&!!getRuntimeHoldReviewJournal();
  function isCurrent(active:Operation){
    return operation.current===active&&liveScope.current===scope&&active.generation===generation.current&&
      foreground.current&&AppState.currentState==='active'&&
      (active.selection===undefined||livePreview.current===active.selection)&&
      canInspectHoldRecovery(session,merchantId,storeId);
  }
  function begin(selection?:HoldReviewPreview):Operation|null{
    if(!allowed||!foreground.current||AppState.currentState!=='active'||
        (operation.current!==null&&operation.current.scope===scope))return null;
    const active={scope,generation:generation.current,selection};
    operation.current=active;
    confirmation.current=null;setConfirmed(false);setBusy(true);setResult(null);setNotice('');
    return active;
  }
  function finish(active:Operation){
    if(operation.current===active){
      operation.current=null;
      if(liveScope.current===scope){setBusy(false);setBlocked(coordinator.isBlocked());}
    }
  }
  function confirm(){
    if(!preview||busy||blocked||!allowed||!foreground.current||AppState.currentState!=='active')return;
    confirmation.current={scope,preview,generation:generation.current};
    setConfirmed(true);setResult(null);setNotice('');
  }
  async function submit(){
    const consent=confirmation.current;
    if(!preview||!consent||consent.scope!==scope||consent.preview!==preview||
        consent.generation!==generation.current||blocked)return;
    const selected=preview;
    const active=begin(selected);
    if(!active)return;
    try{
      const receipt=await coordinator.submit({...scope,preview:selected,confirmed:true});
      if(isCurrent(active)){
        setResult({kind:'SUBMITTED',requestId:receipt.requestId});
        onPreviewConsumed(selected);
      }
    }catch{
      if(isCurrent(active)){
        setNotice('Talep sonucu doğrulanamadı. Yeniden gönderme; cihazdaki talebi aşağıdan doğrula.');
        onPreviewConsumed(selected);
      }
    }finally{finish(active);}
  }
  async function recover(){
    const active=begin();
    if(!active)return;
    try{
      const entry=await coordinator.recover(scope);
      if(isCurrent(active))setResult(entry===null?{kind:'EMPTY'}:{kind:'OBSERVED',entry});
    }catch{
      if(isCurrent(active))setNotice('Talep doğrulanamadı. Kayıt korunur; yeniden gönderim yapılmaz.');
    }finally{finish(active);}
  }

  if(!allowed)return null;
  const s=StyleSheet.create({
    box:{borderWidth:1,borderColor:palette.border,borderRadius:12,padding:space.md,marginTop:space.md},
    title:{fontWeight:'800',color:palette.ink},
    hint:{color:palette.muted,marginTop:space.sm,lineHeight:21},
    warning:{color:palette.caution,marginTop:space.sm,lineHeight:21},
    button:{borderWidth:1,borderColor:palette.border,borderRadius:10,minHeight:layoutTokens.minTouchTarget,
      justifyContent:'center',paddingHorizontal:space.md,marginTop:space.md},
  });
  return <View testID="hold-submission-panel" style={s.box}>
    <Text style={s.title}>HOLD inceleme talebi</Text>
    <Text style={s.warning}>Bu talep yalnızca inceleme kaydı oluşturur. Ödeme yapmaz, satış blokajını kaldırmaz.</Text>
    {preview&&!blocked?<View testID="hold-submission-selection">
      <Text style={s.hint}>{'Mutabakat: '+preview.handoff.caseId}</Text>
      <Text style={s.hint}>{'Kanıt: '+preview.entry.evidenceId}</Text>
      <Pressable testID="hold-submission-confirm" accessibilityRole="button" style={s.button}
        disabled={busy||confirmed} accessibilityState={{disabled:busy||confirmed}} onPress={confirm}>
        <Text style={s.title}>Bu kanıt için inceleme talebi oluştur</Text>
      </Pressable>
      {confirmed?<View>
        <Text style={s.hint}>Seçim yeniden doğrulanır ve talep kimliği gönderimden önce cihazda saklanır. Göndermek istiyor musun?</Text>
        <Pressable testID="hold-submission-send" accessibilityRole="button" style={s.button}
          disabled={busy} accessibilityState={{disabled:busy}} onPress={submit}>
          <Text style={s.title}>Onayla ve talebi gönder</Text>
        </Pressable>
        <Pressable testID="hold-submission-cancel" accessibilityRole="button" style={s.button}
          disabled={busy} accessibilityState={{disabled:busy}} onPress={()=>{
            confirmation.current=null;setConfirmed(false);
          }}>
          <Text style={s.title}>Vazgeç</Text>
        </Pressable>
      </View>:null}
    </View>:null}
    {blocked?<Text testID="hold-submission-blocked" style={s.warning}>
      Yeni talep gönderilmeden önce bu kapsamdaki yerel talep doğrulanmalı.
    </Text>:null}
    <Pressable testID="hold-submission-recover" accessibilityRole="button" style={s.button}
      disabled={busy} accessibilityState={{disabled:busy}} onPress={recover}>
      <Text style={s.title}>Cihazdaki talebi sunucuda doğrula</Text>
    </Pressable>
    {busy?<Text accessibilityLiveRegion="polite" style={s.hint}>Doğrulanıyor…</Text>:null}
    {result?.kind==='SUBMITTED'?<Text testID="hold-submission-sent" accessibilityLiveRegion="polite" style={s.warning}>
      {'Talep alındı: '+result.requestId+'. Yerel kayıt korunur; ayrıca sunucuda doğrula. İşlem blokajı sürer.'}
    </Text>:null}
    {result?.kind==='OBSERVED'?<Text testID="hold-submission-observed" accessibilityLiveRegion="polite" style={s.warning}>
      {'Talep: '+result.entry.requestId+' · '+labels[result.entry.state]+'. Talebin sunucuda bulunduğu doğrulandı; işlem blokajı sürer.'}
    </Text>:null}
    {result?.kind==='EMPTY'?<Text testID="hold-submission-empty" style={s.warning}>
      Bu kapsamda doğrulanmayı bekleyen yerel talep yok. Bu sonuç ödeme veya blokaj kaldırma yetkisi değildir.
    </Text>:null}
    {notice?<Text testID="hold-submission-notice" accessibilityLiveRegion="polite" style={s.warning}>{notice}</Text>:null}
  </View>;
}
