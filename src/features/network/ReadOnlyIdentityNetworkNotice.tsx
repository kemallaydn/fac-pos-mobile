import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {layoutTokens, space, type PosPalette} from '../../design-system/posTheme';
import PosNotice from '../../design-system/components/PosNotice';

type Props = Readonly<{
  palette: PosPalette;
  testIDPrefix: 'catalog' | 'price-lookup';
  enabled: boolean;
  onRetry(): void;
}>;

/** Only an explicit, authorized identity GET retry. Never replay a payment. */
export default function ReadOnlyIdentityNetworkNotice({
  palette, testIDPrefix, enabled, onRetry,
}: Props) {
  const s = StyleSheet.create({
    action: {
      minHeight: layoutTokens.minTouchTarget,
      marginTop: space.sm, paddingHorizontal: space.md,
      justifyContent: 'center', alignItems: 'center',
      backgroundColor: palette.surfaceAlt, borderColor: palette.border,
      borderWidth: 1, borderRadius: 10,
    },
    text: {color: palette.ink, fontSize: 15, fontWeight: '800'},
    disabled: {opacity: 0.45},
  });
  return (
    <View testID={testIDPrefix + '-network-recovery'}>
      <PosNotice palette={palette} tone="caution"
        testID={testIDPrefix + '-network-notice'}
        title="Bağlantı sorunu"
        message="Ağ veya zaman aşımı hatası. Yalnız ürün kimliği elle yeniden sorgulanabilir; satış ve ödeme başlatılmaz."/>
      <Pressable testID={testIDPrefix + '-network-retry'}
        accessibilityRole="button"
        accessibilityLabel="Ürün kimliği sorgusunu yeniden dene"
        accessibilityHint="Yalnız yetkili mağaza ve terminalde salt okunur ürün sorgusunu tekrarlar; ödeme başlatmaz"
        disabled={!enabled} accessibilityState={{disabled: !enabled}}
        onPress={() => {if (enabled) onRetry();}}
        style={[s.action, !enabled && s.disabled]}>
        <Text style={s.text}>Yeniden sorgula</Text>
      </Pressable>
    </View>
  );
}
