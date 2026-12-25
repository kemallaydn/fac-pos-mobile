import React,{useEffect,useRef,useState} from 'react';
import {AppState,Pressable,StyleSheet,Text,View} from 'react-native';
import {useRecoveryReadScope} from './useRecoveryReadScope';
import {layoutTokens,space,type PosPalette} from '../../design-system/posTheme';
import {createPosApiClient,type SaleRecoveryReviewEntry} from '../../infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../session/posSessionModel';
import {readPendingHoldReview} from '../../infrastructure/sqlite/HoldReviewRead';
import {canInspectHoldRecovery,inspectPendingHoldReview,type HoldRecoveryInspection} from './inspectPendingHoldReview';

type Props=Readonly<{palette:PosPalette;baseUrl:string;session:PosSessionSnapshot;merchantId:string;storeId:string}>;
type State='IDLE'|'CHECKING'|'UNAVAILABLE'|HoldRecoveryInspection;
const labels:Record<SaleRecoveryReviewEntry['state'],string>={
  PENDING:'Bekliyor',EXPIRED:'Süresi doldu',HOLD_APPROVED:'Blokaj onaylandı',REJECTED:'Talep reddedildi',
};
export default function HoldReviewRecoveryPanel({palette,baseUrl,session,merchantId,storeId}:Props){
  const [state,setState]=useState<State>('IDLE');
  const {scope,current:currentScope}=useRecoveryReadScope(session,merchantId,storeId,baseUrl);
  const [boundScope,setBoundScope]=useState(scope);
  const generation=useRef(0);
  const pending=useRef(false);
  const [foregroundEpoch,setForegroundEpoch]=useState(0);
  const mounted=useRef(true);
  const lifecycle=useRef({active:AppState.currentState==='active',epoch:0});
  const inForeground=()=>boundScope===scope&&currentScope()&&mounted.current&&lifecycle.current.active&&lifecycle.current.epoch===foregroundEpoch&&AppState.currentState==='active';
  const allowed=canInspectHoldRecovery(session,merchantId,storeId);
  useEffect(()=>{
    mounted.current=true;
    const invalidate=()=>{generation.current++;pending.current=false;};
    const reset=()=>{invalidate();setState('IDLE');};
    reset();setBoundScope(scope);
    const sub=AppState.addEventListener('change',next=>{
      const active=next==='active';
      if(lifecycle.current.active===active)return;
      lifecycle.current={active,epoch:lifecycle.current.epoch+1};
      setForegroundEpoch(lifecycle.current.epoch);reset();
    });
    return ()=>{mounted.current=false;invalidate();sub.remove();};
  },[scope]);
  async function inspect(){
    if(!inForeground()||pending.current||!allowed)return;
    const token=++generation.current;
    const isCurrent=()=>token===generation.current&&inForeground();
    pending.current=true;setState('CHECKING');
    try{
      const result=await inspectPendingHoldReview({baseUrl:baseUrl.trim(),session,merchantId,storeId},{
        clientForOrigin:origin=>createPosApiClient({baseUrl:origin,timeoutMs:8000}),read:readPendingHoldReview,isCurrent,
      });
      if(isCurrent()&&canInspectHoldRecovery(session,merchantId,storeId))setState(result);
    }catch{
      if(isCurrent())setState('UNAVAILABLE');
    }finally{
      if(token===generation.current)pending.current=false;
    }
  }
  if(!allowed||!inForeground())return null;
  const s=StyleSheet.create({
    box:{borderWidth:1,borderColor:palette.border,borderRadius:12,padding:space.md,marginTop:space.md},
    title:{fontWeight:'800',color:palette.ink},
    hint:{color:palette.muted,marginTop:space.sm,lineHeight:21},
    warning:{color:palette.caution,marginTop:space.sm,lineHeight:21},
    button:{borderWidth:1,borderColor:palette.border,borderRadius:10,minHeight:layoutTokens.minTouchTarget,
      justifyContent:'center',paddingHorizontal:space.md,marginTop:space.md},
  });
  return <View testID="hold-recovery-panel" style={s.box}>
    <Text style={s.title}>Cihazdaki inceleme talebini kurtar</Text>
    <Text style={s.hint}>Yalnızca bu sunucu, kullanıcı ve mağazaya ait kayıt sorgulanır. Yeniden gönderim veya kayıt silme yapılmaz.</Text>
    <Pressable testID="hold-recovery-inspect" accessibilityRole="button" disabled={state==='CHECKING'}
      accessibilityState={{disabled:state==='CHECKING'}} style={s.button} onPress={()=>{void inspect();}}>
      <Text style={s.title}>Bekleyen talebi doğrula</Text>
    </Pressable>
    {state==='CHECKING'?<Text style={s.hint}>Doğrulanıyor…</Text>:null}
    {state==='UNAVAILABLE'?<Text testID="hold-recovery-unavailable" accessibilityLiveRegion="polite" style={s.warning}>
      Talep doğrulanamadı. Yeniden gönderim yapılmaz; işlem blokajı sürer.
    </Text>:null}
    {typeof state!=='string'&&state.kind==='EMPTY'?<Text testID="hold-recovery-empty" style={s.warning}>
      Bu kapsamda bekleyen yerel talep yok. Bu sonuç ödeme veya blokaj kaldırma yetkisi değildir.
    </Text>:null}
    {typeof state!=='string'&&state.kind==='FOUND'?<View testID="hold-recovery-found">
      <Text style={s.hint}>{'Talep: '+state.entry.requestId}</Text>
      <Text style={s.hint}>{'Kanıt: '+state.entry.evidenceId}</Text>
      <Text style={s.warning}>{labels[state.entry.state]+' · Yerel kayıt korunur; işlem blokajı sürer.'}</Text>
    </View>:null}
  </View>;
}
