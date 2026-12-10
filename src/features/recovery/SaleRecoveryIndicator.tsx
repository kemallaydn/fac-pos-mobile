import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {readSaleRecovery, type SaleRecoveryState} from '../../infrastructure/sqlite/SaleRecoveryRead';

type State = SaleRecoveryState | 'CHECKING';

export default function SaleRecoveryIndicator({palette}:Readonly<{palette:PosPalette}>) {
  const [state,setState]=useState<State>('UNAVAILABLE');
  const [foreground,setForeground]=useState(AppState.currentState==='active');
  const generation=useRef(0);
  const mounted=useRef(false);
  const foregroundRef=useRef(false);
  const pending=useRef(false);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const invalidate=useCallback(()=>{
    generation.current++;
    pending.current=false;
    if(timer.current!==null){clearTimeout(timer.current);timer.current=null;}
  },[]);
  const refresh=useCallback(()=>{
    if(!mounted.current||!foregroundRef.current||AppState.currentState!=='active'||pending.current)return;
    const token=++generation.current;
    pending.current=true;
    setState('CHECKING');
    const finish=(result:unknown)=>{
      if(!mounted.current||token!==generation.current)return;
      invalidate();
      if(foregroundRef.current&&AppState.currentState==='active'){
        setState(result==='EMPTY'||result==='BLOCKED'?result:'UNAVAILABLE');
      }else{
        setState('UNAVAILABLE');
      }
    };
    // Bound the read, not the native operation. A silent native bridge cannot
    // hold the UI forever or publish a late EMPTY after the deadline.
    timer.current=setTimeout(()=>finish('UNAVAILABLE'),5000);
    try {Promise.resolve(readSaleRecovery()).then(finish,()=>finish('UNAVAILABLE'));}
    catch {finish('UNAVAILABLE');}
  },[invalidate]);
  useEffect(()=>{
    mounted.current=true;
    const applyForeground=(active:boolean)=>{
      if(!mounted.current)return;
      if(active===foregroundRef.current)return;
      foregroundRef.current=active;
      setForeground(active);
      if(active){refresh();}
      else {invalidate();setState('UNAVAILABLE');}
    };
    const sub=AppState.addEventListener('change',next=>applyForeground(next==='active'));
    applyForeground(AppState.currentState==='active');
    return ()=>{
      mounted.current=false;
      foregroundRef.current=false;
      invalidate();
      sub.remove();
    };
  },[invalidate,refresh]);
  const disabled=!foreground||state==='CHECKING';
  const s=StyleSheet.create({
    box:{borderWidth:1,borderColor:palette.border,borderRadius:12,padding:space.md,
      marginBottom:space.lg,backgroundColor:palette.surface},
    title:{fontWeight:'800',color:palette.ink},
    message:{color:palette.caution,marginTop:space.sm,lineHeight:21},
    button:{minHeight:layoutTokens.minTouchTarget,justifyContent:'center',marginTop:space.sm},
  });
  const message:Record<State,string>={
    CHECKING:'Yerel satış kurtarma kaydı kontrol ediliyor. Finansal işlemler kapalı.',
    BLOCKED:'Bu cihazda çözümlenmemiş satış kaydı var. Yeniden ödeme başlatma; yetkili mutabakat incelemesi gerekir.',
    UNAVAILABLE:'Yerel satış kurtarma durumu doğrulanamadı. Finansal işlemler kapalı.',
    EMPTY:'Yerel bekleyen satış kaydı bulunmadı. Bu sonuç ödeme yetkisi veya banka doğrulaması değildir.',
  };
  return <View style={s.box} testID="sale-recovery-indicator">
    <Text style={s.title}>Satış kurtarma durumu</Text>
    <Text testID="sale-recovery-message" style={s.message} accessibilityLiveRegion="polite">{message[state]}</Text>
    <Pressable testID="sale-recovery-refresh" accessibilityRole="button"
      disabled={disabled} accessibilityState={{disabled}}
      onPress={refresh} style={s.button}>
      <Text style={s.title}>Yerel kaydı yeniden kontrol et</Text>
    </Pressable>
  </View>;
}
