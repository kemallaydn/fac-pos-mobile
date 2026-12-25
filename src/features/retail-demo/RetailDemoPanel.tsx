import React,{useRef,useState} from 'react';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import {layoutTokens,space,type PosPalette} from '../../design-system/posTheme';
import DemoProviderReportPanel from './DemoProviderReportPanel';
import DemoCollectionsPanel from './DemoCollectionsPanel';
import DemoOutputPanel from './DemoOutputPanel';
import DemoBenefitPanel from './DemoBenefitPanel';
import DemoFiscalRecipientPanel,{EXAMPLE_RECIPIENT_RULE} from './DemoFiscalRecipientPanel';
import DemoOfferPanel from './DemoOfferPanel';
import DemoPartySelector from './DemoPartySelector';
import DemoRefundPanel from './DemoRefundPanel';
import DemoCustomerPanel from './DemoCustomerPanel';
import AmountEntryPad from '../cashier/AmountEntryPad';
import {formatEntryMinor} from '../../domain/sales/amountEntry';
import PosActionButton from '../../design-system/components/PosActionButton';
import {allocateDemoTender,DEMO_PRODUCTS,type DemoLine,formatDemoMinor,makeDemoQuote,parseDemoInteger,parseDemoMinor} from './retailDemoModel';

/** Development rehearsal: no session, network, persistence, scanner or provider. */
export default function RetailDemoPanel({palette}:Readonly<{palette:PosPalette}>){
  const [open,setOpen]=useState(false);
  const [customerEpoch,setCustomerEpoch]=useState(0);
  const [lines,setLines]=useState<readonly DemoLine[]>([]);
  const [grams,setGrams]=useState('500');
  const [discount,setDiscount]=useState('0');
  const [tax,setTax]=useState('');
  const [card,setCard]=useState('0');
  const [cash,setCash]=useState('0');
  const locked=useRef(false);
  const [pad,setPad]=useState<'card'|'cash'|null>(null);
  const [padWarning,setPadWarning]=useState('');
  const [reviewed,setReviewed]=useState<object|null>(null);
  const reviewScope=useRef<{signature:string;epoch:object}>({signature:'',epoch:{}});
  const padRef=useRef<'card'|'cash'|null>(null);
  const openPad=(field:'card'|'cash')=>{if(!locked.current&&!padRef.current){padRef.current=field;setPad(field);setPadWarning('');}};
  const closePad=()=>{padRef.current=null;setPad(null);};
  const [outcome,setOutcome]=useState<'PREVIEW'|'HOLD'|'DECLINED'|null>(null);
  const styles=StyleSheet.create({
    panel:{gap:space.md,padding:space.md,borderWidth:1,borderColor:palette.border,borderRadius:12,backgroundColor:palette.surface},
    text:{color:palette.ink,fontSize:16},
    title:{color:palette.ink,fontSize:18,fontWeight:'800'},
    caution:{color:palette.caution,fontWeight:'800',fontSize:15},
    input:{color:palette.ink,borderWidth:1,borderColor:palette.border,borderRadius:8,minHeight:layoutTokens.minTouchTarget,padding:space.md},
  });
  const reset=()=>{setReviewed(null);setCustomerEpoch(old=>old+1);locked.current=false;closePad();setPadWarning('');setLines([]);setGrams('500');setDiscount('0');setTax('');setCard('0');setCash('0');setOutcome(null);};
  const action=(id:string,label:string,onPress:()=>void,disabled=false)=>disabled
    ?<PosActionButton key={id} palette={palette} testID={id} label={label} accessibilityLabel={label} disabled/>
    :<PosActionButton key={id} palette={palette} testID={id} label={label} accessibilityLabel={label} onPress={onPress}/>;
  const input=(id:string,label:string,value:string,change:(next:string)=>void)=><View>
    <Text style={styles.text}>{label}</Text>
    <TextInput style={styles.input} testID={id} accessibilityLabel={label} value={value} onChangeText={next=>{if(!locked.current&&!padRef.current)change(next);}} editable={outcome===null&&pad===null} keyboardType="decimal-pad" maxLength={10}/>
  </View>;
  const discountBps=parseDemoMinor(discount),taxBps=tax===''?null:parseDemoMinor(tax);
  const quote=discountBps===null||tax!==''&&taxBps===null?null:makeDemoQuote(lines,discountBps,taxBps);
  const cardMinor=parseDemoMinor(card),cashMinor=parseDemoMinor(cash);
  const tender=quote&&cardMinor!==null&&cashMinor!==null?allocateDemoTender(quote.total,cardMinor,cashMinor):null;
  const signature=JSON.stringify([customerEpoch,lines.map(l=>[l.product.id,l.quantity]),discount,tax,card,cash,pad]);
  if(reviewScope.current.signature!==signature)reviewScope.current={signature,epoch:{}};
  const reviewEpoch=reviewScope.current.epoch;
  const reviewCurrent=reviewed===reviewEpoch;
  const simulate=(next:'PREVIEW'|'HOLD'|'DECLINED')=>{
    if(!locked.current&&!padRef.current&&tender&&reviewCurrent&&reviewScope.current.epoch===reviewEpoch){locked.current=true;setOutcome(next);}
  };
  if(!__DEV__)return null;
  if(!open)return action('retail-demo-open','Deneme kasasını aç (geliştirme)',()=>setOpen(true));
  return <View testID="retail-demo" style={styles.panel}>
    <Text style={styles.title}>Deneme kasası · Gerçek işlem yok</Text>
    <Text style={styles.caution}>Yalnız sentetik örnek veriler. Tahsilat, mali fiş, stok hareketi, iade ve gerçek müşteri kaydı oluşturulmaz.</Text>
    {action('retail-demo-close','Denemeyi kapat',()=>{reset();setOpen(false);})}
    {action('retail-demo-reset','Yeni deneme başlat',reset)}
    <DemoCustomerPanel key={customerEpoch} palette={palette}/>
    <DemoPartySelector key={'customer-'+customerEpoch} kind='customer' id='customer' palette={palette} locked={outcome!==null}/>
    <Text style={styles.title}>Örnek ürünler</Text>
    {input('retail-demo-grams','Elma net gram (manuel deneme)',grams,setGrams)}
    {DEMO_PRODUCTS.map(product=>action('retail-demo-add-'+product.id,product.name+' · '+formatDemoMinor(product.netMinor)+(product.unit==='GRAM'?'/kg':'/adet'),()=>{
      if(locked.current)return;
      const q=product.unit==='GRAM'?parseDemoInteger(grams,99999):1;
      if(q===null||q===0)return;
      setLines(old=>{
        const previous=old.find(l=>l.product.id===product.id);
        const quantity=(previous?.quantity??0)+q;
        if(quantity>(product.unit==='GRAM'?99999:999))return old;
        return previous?old.map(l=>l.product.id===product.id?{product,quantity}:l):[...old,{product,quantity}];
      });
    },outcome!==null||product.unit==='GRAM'&&(!parseDemoInteger(grams,99999))))}
    {lines.map(l=><View key={l.product.id}>
      <Text style={styles.text}>{l.product.name} · {l.quantity} {l.product.unit==='GRAM'?'g':'adet'}</Text>
      <DemoPartySelector kind='seller' id={l.product.id} palette={palette} locked={outcome!==null}/>
      {action('retail-demo-remove-'+l.product.id,l.product.name+' kaldır',()=>{if(!locked.current)setLines(old=>old.filter(x=>x.product.id!==l.product.id));},outcome!==null)}
    </View>)}
    {input('retail-demo-discount','Örnek indirim yüzdesi',discount,setDiscount)}
    {input('retail-demo-tax','Örnek KDV yüzdesi (boş: ürün örneği)',tax,setTax)}
    <Text style={styles.caution}>Net fiyat üzerinden örnek hesaplama; oranlar ve yuvarlama gerçek vergi politikası değildir.</Text>
    {quote?<View testID="retail-demo-quote">
      {quote.items.map((l,i)=><Text key={i} style={styles.text}>{l.name}: {formatDemoMinor(l.total)}</Text>)}
      <Text style={styles.text}>Net: {formatDemoMinor(quote.net)}</Text>
      <Text style={styles.text}>İndirim: {formatDemoMinor(quote.discount)}</Text>
      <Text style={styles.text}>Örnek KDV: {formatDemoMinor(quote.tax)}</Text>
      <Text style={styles.title}>Deneme toplamı: {formatDemoMinor(quote.total)}</Text>
    </View>:<Text style={styles.caution}>Geçerli deneme sepeti ve oranlar gerekli.</Text>}
    {action('retail-demo-card-pad','Kart tutarını tuş takımıyla gir',()=>openPad('card'),outcome!==null||pad!==null)}
    {input('retail-demo-card','Simüle kart tutarı (TL)',card,setCard)}
    {action('retail-demo-clear-card','Kart tutarını sıfırla',()=>{if(!locked.current&&!padRef.current)setCard('0');},outcome!==null||pad!==null)}
    {action('retail-demo-cash-pad','Nakit tutarını tuş takımıyla gir',()=>openPad('cash'),outcome!==null||pad!==null)}
    {input('retail-demo-cash','Simüle alınan nakit (TL)',cash,setCash)}
    {action('retail-demo-clear-cash','Nakit tutarını sıfırla',()=>{if(!locked.current&&!padRef.current)setCash('0');},outcome!==null||pad!==null)}
    {pad?<AmountEntryPad palette={palette} entryId={'retail-demo-'+pad} currency={{code:'TRY',minorDigits:2}}
      initialMinor={String((pad==='card'?cardMinor:cashMinor)??0)}
      onCancel={()=>{if(padRef.current===pad)closePad();}}
      onAccept={minor=>{
        if(padRef.current!==pad||locked.current)return;
        if(BigInt(minor)>999999999n){setPadWarning('Deneme tutarı sınırı aşıldı. Önceki tutar korunuyor.');closePad();return;}
        const value=formatEntryMinor({code:'TRY',minorDigits:2},minor);
        (pad==='card'?setCard:setCash)(value);
        closePad();
      }}/>:null}
    {padWarning?<Text style={styles.caution} accessibilityLiveRegion="polite">{padWarning}</Text>:null}
    {tender?<Text style={styles.text}>Nakit uygulanan: {formatDemoMinor(tender.cashApplied)} · Para üstü: {formatDemoMinor(tender.change)}</Text>:
      <Text style={styles.caution}>Deneme dağılımı tutarı tam karşılamalı.</Text>}
    <DemoOfferPanel palette={palette} revision={JSON.stringify([customerEpoch,lines.map(l=>[l.product.id,l.quantity]),discount,tax,card,cash])}
      hasBasket={!!quote} hasCard={cardMinor!==null&&cardMinor>0} locked={outcome!==null}/>
    <DemoProviderReportPanel key={'report-'+customerEpoch} palette={palette}/>
    <DemoCollectionsPanel key={'collect-'+customerEpoch} palette={palette} locked={outcome!==null}/>
    <DemoBenefitPanel key={'benefit-'+customerEpoch} palette={palette} locked={outcome!==null}/>
    {quote?.total===0?<Text testID="retail-demo-zero-blocked" style={styles.caution}>Sıfır tutarlı örnek belge tamamlanmaz; gerçek belge kuralı doğrulanmadı.</Text>:null}
    {action('retail-demo-review','Örnek ödeme dağılımını incele',()=>{
      if(!locked.current&&!padRef.current&&tender&&reviewScope.current.epoch===reviewEpoch)setReviewed(reviewEpoch);
    },!tender||outcome!==null||pad!==null)}
    {reviewCurrent&&tender?<View testID="retail-demo-reviewed">
      <Text style={styles.caution}>Yalnız deneme dağılımı · Gerçek kart bilgisi veya tahsilat yok.</Text>
      <Text style={styles.text}>Örnek kart: {formatDemoMinor(tender.card)} · Örnek nakit: {formatDemoMinor(tender.cashApplied)} · Para üstü: {formatDemoMinor(tender.change)}</Text>
      {action('retail-demo-review-cancel','Örnek incelemeyi iptal et',()=>{if(!locked.current&&reviewScope.current.epoch===reviewEpoch){reviewScope.current={signature,epoch:{}};setReviewed(null);}},outcome!==null)}
    </View>:null}
    {action('retail-demo-preview','Başarılı senaryo önizle',()=>simulate('PREVIEW'),!tender||!reviewCurrent||outcome!==null||pad!==null)}
    {action('retail-demo-hold','Belirsiz senaryo önizle',()=>simulate('HOLD'),!tender||!reviewCurrent||outcome!==null||pad!==null)}
    {action('retail-demo-decline','Reddedilen senaryo önizle',()=>simulate('DECLINED'),!tender||!reviewCurrent||outcome!==null||pad!==null)}
    {outcome?<View testID="retail-demo-outcome">
      <Text style={styles.caution}>{outcome==='PREVIEW'?'SİMÜLASYON · Mali değeri yok · Tahsilat yapılmadı':outcome==='HOLD'?'SİMÜLASYON · Belirsiz sonuç · Yeniden tahsilat yok':'SİMÜLASYON · Reddedilen örnek · Tahsilat yapılmadı'}</Text>
      {outcome==='PREVIEW'&&quote&&tender?<Text style={styles.text}>Örnek önizleme: {formatDemoMinor(quote.total)} · Kart {formatDemoMinor(tender.card)} · Nakit {formatDemoMinor(tender.cashApplied)}</Text>:null}
    </View>:null}
    {outcome==='PREVIEW'&&quote&&tender?<DemoOutputPanel palette={palette}/>:null}
    {outcome==='PREVIEW'&&quote&&tender?<DemoFiscalRecipientPanel palette={palette} total={quote.total} rule={EXAMPLE_RECIPIENT_RULE}/>:null}
    {outcome==='PREVIEW'&&quote&&tender?<DemoRefundPanel palette={palette} total={quote.total}/>:null}
  </View>;
}
