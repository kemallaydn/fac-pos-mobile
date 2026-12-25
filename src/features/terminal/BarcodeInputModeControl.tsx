import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {layoutTokens,space,type PosPalette} from '../../design-system/posTheme';
import type {BarcodeEntryMode} from './useBarcodeEntryMode';

export default function BarcodeInputModeControl({palette,mode,enabled,onToggle,testID}:Readonly<{
  palette:PosPalette;mode:BarcodeEntryMode;enabled:boolean;onToggle():void;testID:string;
}>) {
  const scanner=mode==='SCANNER';
  const s=StyleSheet.create({
    button:{minHeight:layoutTokens.minTouchTarget,borderWidth:1,borderColor:palette.border,borderRadius:10,
      paddingHorizontal:space.md,marginTop:space.sm,justifyContent:'center',backgroundColor:palette.surfaceAlt},
    disabled:{opacity:0.45},label:{fontWeight:'700',color:palette.ink},hint:{fontSize:13,color:palette.muted,marginTop:space.xs,lineHeight:20},
  });
  return <View>
    <Pressable testID={testID} accessibilityRole="switch" accessibilityLabel="Barkod için fiziksel klavye modu"
      accessibilityHint="Yalnızca ekran klavyesi tercihini değiştirir; ürün sorgusu veya ödeme başlatmaz"
      accessibilityState={{checked:scanner,disabled:!enabled}} disabled={!enabled}
      style={[s.button,!enabled&&s.disabled]} onPress={onToggle}>
      <Text style={s.label}>{scanner?'Giriş: Fiziksel klavye / okuyucu':'Giriş: Ekran klavyesi'}</Text>
    </Pressable>
    <Text style={s.hint}>{scanner?'Ekran klavyesi kapalı istenir. Elle yazmak için giriş modunu değiştir.':'Fiziksel klavye kullanıyorsan ekran klavyesini kapatabilirsin.'}</Text>
  </View>;
}
