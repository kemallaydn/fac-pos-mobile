import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import {readSaleRecovery, type SaleRecoveryState} from '../../infrastructure/sqlite/SaleRecoveryRead';

type State = SaleRecoveryState | 'CHECKING';

export default function SaleRecoveryIndicator({palette}:Readonly<{palette:PosPalette}>) {
  const [state,setState]=useState<State>('CHECKING');
  const generation=useRef(0);
  const refresh=useCallback(async()=>{
    const token=++generation.current;
    setState('CHECKING');
    const result=await readSaleRecovery();
    if(token===generation.current)setState(result);
  },[]);
  useEffect(()=>{
    if(AppState.currentState===null || AppState.currentState==='active' || AppState.currentState==='unknown') {
      void refresh();
    }
    const sub=AppState.addEventListener('change',next=>{
      if(next==='active'){void refresh();}
      else {generation.current++;setState('CHECKING');}
    });
    const invalidateRequests=()=>{generation.current++;};
    return ()=>{invalidateRequests();sub.remove();};
  },[refresh]);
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
      disabled={state==='CHECKING'} accessibilityState={{disabled:state==='CHECKING'}}
      onPress={()=>{void refresh();}} style={s.button}>
      <Text style={s.title}>Yerel kaydı yeniden kontrol et</Text>
    </Pressable>
  </View>;
}
