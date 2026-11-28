import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {space,type PosPalette} from '../../design-system/posTheme';
import type {SaleRecoveryState} from '../../infrastructure/sqlite/SaleRecoveryRead';
import type {DayCloseAssessment,DayCloseCountCode,DayCloseAmountCode} from './dayCloseAssessment';

export type DayCloseLocalState=SaleRecoveryState|'CHECKING';
const localLabels:Record<DayCloseLocalState,string>={
  CHECKING:'Yerel satış kurtarma kaydı kontrol ediliyor.',
  EMPTY:'Yerel bekleyen satış kaydı bulunmadı. Bu sonuç banka veya mali kapanış doğrulaması değildir.',
  BLOCKED:'Bu cihazda çözümlenmemiş satış kaydı var. Yetkili mutabakat incelemesi gerekiyor.',
  UNAVAILABLE:'Yerel satış kurtarma durumu doğrulanamadı. Kayıt yok sonucu çıkarılamaz.',
};
const countLabels:Record<DayCloseCountCode,string>={
  PENDING_SALES:'Bekleyen satış',RECONCILIATION_SALES:'Mutabakat incelemesindeki satış',
  REFUND_REVIEW_SALES:'İade incelemesi gereken satış',EXCLUDED_REVIEW_SALES:'Tamamlanan toplamı dışında iade incelemesi',
};
const amountLabels:Record<DayCloseAmountCode,string>={
  PENDING_CONFIRMED:'Bekleyen satışlarda doğrulanmış tutar',
  RECONCILIATION_CONFIRMED:'Mutabakat incelemesindeki doğrulanmış tutar',
  UNRESOLVED_SALE_REQUESTS:'Belirsiz/bekleyen satış talebi (tahsilat değil)',
  UNRESOLVED_REFUND_REQUESTS:'Belirsiz/bekleyen iade talebi (toplamdan düşülmedi)',
  EXCLUDED_CONFIRMED_REFUNDS:'Tamamlanan toplamı dışında doğrulanmış iade',
  EXCLUDED_UNRESOLVED_REFUNDS:'Tamamlanan toplamı dışında belirsiz iade',
};

export default function DayCloseChecklist({palette,assessment,localState,formatMinor}:Readonly<{
  palette:PosPalette;assessment:DayCloseAssessment;localState:DayCloseLocalState;
  formatMinor:(minor:string,digits:number)=>string;
}>){
  const styles=StyleSheet.create({
    box:{borderTopWidth:1,borderTopColor:palette.border,paddingTop:space.lg,marginTop:space.md},
    title:{color:palette.ink,fontSize:18,fontWeight:'800'},
    heading:{color:palette.ink,fontSize:16,fontWeight:'700',marginTop:space.md},
    hint:{color:palette.muted,fontSize:14,lineHeight:21,marginTop:space.sm},
    warning:{color:palette.caution,fontSize:14,lineHeight:21,marginTop:space.sm},
  });
  return <View style={styles.box} testID="day-close-checklist">
    <Text style={styles.title}>Gün sonu kontrol listesi</Text>
    <Text style={styles.hint} testID="day-close-no-authority">
      Bu liste rapor anındaki kayıtları incelemek içindir. Mali gün sonu veya banka mutabakatı değildir.
      Bu ekrandan gün sonu kapatılamaz; tüm alanların sıfır olması kapatma onayı vermez.
    </Text>
    <Text style={styles.heading}>Cihazdaki satış kurtarma kaydı</Text>
    <Text style={styles.warning} testID="day-close-local-state" accessibilityLiveRegion="polite">
      {localLabels[localState]}
    </Text>
    <Text style={styles.hint}>Yerel kontrol cihaz geneli içindir; seçili mağaza ve günle sınırlı değildir.</Text>
    <Text style={styles.heading}>Rapor istisnaları</Text>
    <Text style={styles.warning} testID="day-close-unbound">
      {'Parasal toplamlara dahil edilmeyen rezervasyon: '+assessment.unboundReservationCount}
    </Text>
    {!assessment.hasReportExceptions?<Text style={styles.hint} testID="day-close-no-exceptions">
      Rapor anında bu alanlarda istisna görünmüyor. Yerel kontrol ve yetkili inceleme ayrıca değerlendirilir.
    </Text>:null}
    {assessment.currencies.map(row=><View key={row.currency.code+':'+row.currency.minorDigits}
      testID={'day-close-currency-'+row.currency.code+'-'+row.currency.minorDigits}>
      <Text style={styles.heading}>{row.currency.code+' · '+row.currency.minorDigits+' ondalık basamak'}</Text>
      {row.exceptions.length?row.exceptions.map(exception=><Text key={exception.code} style={styles.warning}
        testID={'day-close-exception-'+row.currency.code+'-'+row.currency.minorDigits+'-'+exception.code}>
        {exception.kind==='COUNT'?countLabels[exception.code]+': '+exception.count:
          amountLabels[exception.code]+': '+formatMinor(exception.minor,row.currency.minorDigits)+' '+row.currency.code}
      </Text>):<Text style={styles.hint}>Bu para birimi için listelenen rapor istisnası yok.</Text>}
    </View>)}
    <Text style={styles.hint}>Para birimleri ayrı değerlendirilir. İstisna satırları aynı satışı kapsayabilir; birbirine eklenmez.</Text>
  </View>;
}
