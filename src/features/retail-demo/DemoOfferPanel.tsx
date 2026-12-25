import React,{useLayoutEffect,useRef,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import PosActionButton from '../../design-system/components/PosActionButton';
import {space,type PosPalette} from '../../design-system/posTheme';

const OFFERS=[
 {id:'basket-a',kind:'BASKET',label:'Örnek sepet kampanyası A',state:'AVAILABLE'},
 {id:'basket-b',kind:'BASKET',label:'Örnek sepet kampanyası B',state:'AVAILABLE'},
 {id:'expired',kind:'BASKET',label:'Örnek süresi dolmuş kampanya',state:'EXPIRED'},
 {id:'excluded',kind:'BASKET',label:'Örnek kapsam dışı kampanya',state:'EXCLUDED'},
 {id:'card-a',kind:'PAYMENT',label:'Örnek kart kampanyası',state:'AVAILABLE'},
] as const;
type Props=Readonly<{palette:PosPalette;revision:string;hasBasket:boolean;hasCard:boolean;locked:boolean}>;
/** A revision change destroys the prior selection. This is only an example display,
 * never a quote or automatic repricing path. */
export default function DemoOfferPanel(props:Props){
 return __DEV__?<OfferEntry key={props.revision} {...props}/>:null;
}
function OfferEntry({palette,hasBasket,hasCard,locked}:Props){
 const [basket,setBasket]=useState<string|null>(null);
 const [payment,setPayment]=useState<string|null>(null);
 const active=useRef(false),lock=useRef(locked);lock.current=locked;
 useLayoutEffect(()=>{active.current=true;return ()=>{active.current=false;};},[]);
 const s=StyleSheet.create({root:{gap:space.sm,padding:space.md,borderColor:palette.border,borderWidth:1,borderRadius:8},
   title:{color:palette.ink,fontSize:17,fontWeight:'800'},text:{color:palette.ink},warning:{color:palette.caution}});
 return <View style={s.root} testID="demo-offers">
   <Text style={s.title}>Örnek kampanya incelemesi</Text>
   <Text style={s.warning}>Seçim örnektir. Fiyat veya ödeme tutarı değişmez; onaylı teklif gerekli.</Text>
   <Text testID='demo-offer-basket-selected' style={s.text}>Sepet kampanyası: {basket??'Seçilmedi'}</Text>
   <Text testID='demo-offer-payment-selected' style={s.text}>Ödeme kampanyası: {payment??'Seçilmedi'}</Text>
   {!hasBasket?<Text style={s.warning}>Örnek sepet boş.</Text>:null}
   {OFFERS.map(offer=>{
     const disabled=locked||!hasBasket||offer.state!=='AVAILABLE'||offer.kind==='PAYMENT'&&!hasCard;
     const suffix=offer.state==='EXPIRED'?' · Süresi dolmuş':offer.state==='EXCLUDED'?' · Kapsam dışı':
      offer.kind==='PAYMENT'&&!hasCard?' · Kart örneği seçilmeli':'';
     const base={palette,testID:'demo-offer-'+offer.id,label:offer.label+suffix,accessibilityLabel:offer.label+suffix};
     return disabled?<PosActionButton key={offer.id} {...base} disabled/>:
       <PosActionButton key={offer.id} {...base} onPress={()=>{if(!active.current||lock.current)return;(offer.kind==='BASKET'?setBasket:setPayment)(offer.label);}}/>;
   })}
   {locked?<Text style={s.warning}>Deneme sonucu oluştu; seçimler kapalı.</Text>:<PosActionButton palette={palette} testID="demo-offer-clear" label="Örnek seçimleri temizle" accessibilityLabel="Örnek seçimleri temizle" onPress={()=>{if(active.current&&!lock.current){setBasket(null);setPayment(null);}}}/>}
 </View>;
}
