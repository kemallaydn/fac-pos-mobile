import {dataArray,dataRecord} from '../../domain/strictSnapshot.ts';
import {currencyUnit,minorAmount,minorDecimal,type CurrencyUnit} from '../../domain/sales/exactMoney.ts';
import type {DaySalesRefundReport} from '../../infrastructure/http/PosApiClient.ts';

const saleCounts=['completedCount','pendingCount','reconciliationCount'] as const;
const saleAmounts=['completedNetMinor','completedTaxMinor','completedGrossMinor','completedCashMinor',
  'completedCardMinor','pendingConfirmedMinor','reconciliationConfirmedMinor','unresolvedRequestedMinor'] as const;
const refundCounts=['refundReviewSaleCount','excludedReviewSaleCount'] as const;
const refundAmounts=['confirmedRefundMinor','refundedCashMinor','refundedCardMinor','retainedCompletedMinor',
  'unresolvedRefundRequestedMinor','excludedConfirmedRefundMinor','excludedUnresolvedRefundMinor'] as const;

export type DayCloseCountCode='PENDING_SALES'|'RECONCILIATION_SALES'|'REFUND_REVIEW_SALES'|'EXCLUDED_REVIEW_SALES';
export type DayCloseAmountCode='PENDING_CONFIRMED'|'RECONCILIATION_CONFIRMED'|'UNRESOLVED_SALE_REQUESTS'|
  'UNRESOLVED_REFUND_REQUESTS'|'EXCLUDED_CONFIRMED_REFUNDS'|'EXCLUDED_UNRESOLVED_REFUNDS';
export type DayCloseException=
  | Readonly<{kind:'COUNT';code:DayCloseCountCode;count:number}>
  | Readonly<{kind:'AMOUNT';code:DayCloseAmountCode;minor:string}>;
export type DayCloseCurrencyReview=Readonly<{currency:CurrencyUnit;exceptions:readonly DayCloseException[]}>;
export type DayCloseAssessment=Readonly<{
  unboundReservationCount:string;currencies:readonly DayCloseCurrencyReview[];hasReportExceptions:boolean;
  closingAllowed:false;financialAuthority:'NONE';
}>;

function invalid():never{throw new Error('Invalid day-close review snapshot');}
function counts<K extends string>(row:Readonly<Record<string,unknown>>,keys:readonly K[]):Record<K,number>{
  const result={} as Record<K,number>;
  for(const key of keys){
    const value=row[key];
    if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0||value>200)return invalid();
    result[key]=value;
  }
  return result;
}
function amounts<K extends string>(row:Readonly<Record<string,unknown>>,keys:readonly K[]):Record<K,string>{
  const result={} as Record<K,string>;
  for(const key of keys)result[key]=minorDecimal(minorAmount(row[key]));
  return result;
}
function unit(row:Readonly<Record<string,unknown>>):CurrencyUnit{
  return currencyUnit({code:row.currency,minorDigits:row.minorDigits});
}
const currencyKey=(value:CurrencyUnit)=>value.code+':'+value.minorDigits;

/** Review projection of an already runtime-validated report, not a new HTTP decoder or closing policy.
 * Rechecks data shape, bounded counts, exact amounts and currency pairing before producing checklist rows.
 * The report's reservation-day, scope and snapshot provenance remain the existing API client's responsibility.
 */
export function assessDayClose(report:DaySalesRefundReport):DayCloseAssessment{
  const source=dataRecord(report,['sales','refunds']);
  const sales=dataRecord(source.sales,['merchantId','storeId','day','zone','start','endExclusive','asOf',
    'basis','unboundReservationCount','currencies']);
  const unboundReservationCount=minorDecimal(minorAmount(sales.unboundReservationCount));
  const saleRows=dataArray(sales.currencies,200),refundRows=dataArray(source.refunds,200);
  if(saleRows.length!==refundRows.length)return invalid();
  const refunds=new Map<string,{currency:CurrencyUnit}&Record<typeof refundCounts[number],number>&
    Record<typeof refundAmounts[number],string>>();
  for(const raw of refundRows){
    const row=dataRecord(raw,['currency','minorDigits',...refundCounts,...refundAmounts]);
    const currency=unit(row),key=currencyKey(currency);
    if(refunds.has(key))return invalid();
    refunds.set(key,{currency,...counts(row,refundCounts),...amounts(row,refundAmounts)});
  }
  const seen=new Set<string>();
  let totalCount=0;
  const currencies=saleRows.map((raw):DayCloseCurrencyReview=>{
    const row=dataRecord(raw,['currency','minorDigits',...saleCounts,...saleAmounts]);
    const currency=unit(row),key=currencyKey(currency);
    const sale={...counts(row,saleCounts),...amounts(row,saleAmounts)};
    const refund=refunds.get(key),count=sale.completedCount+sale.pendingCount+sale.reconciliationCount;
    totalCount+=count;
    if(seen.has(key)||!refund||count===0||totalCount>200||refund.refundReviewSaleCount>sale.completedCount||
      refund.excludedReviewSaleCount>sale.pendingCount+sale.reconciliationCount)return invalid();
    seen.add(key);
    const exceptions:DayCloseException[]=[];
    const addCount=(code:DayCloseCountCode,value:number)=>{
      if(value>0)exceptions.push(Object.freeze({kind:'COUNT',code,count:value}));
    };
    const addAmount=(code:DayCloseAmountCode,value:string)=>{
      if(value!=='0')exceptions.push(Object.freeze({kind:'AMOUNT',code,minor:value}));
    };
    addCount('PENDING_SALES',sale.pendingCount);
    addCount('RECONCILIATION_SALES',sale.reconciliationCount);
    addAmount('PENDING_CONFIRMED',sale.pendingConfirmedMinor);
    addAmount('RECONCILIATION_CONFIRMED',sale.reconciliationConfirmedMinor);
    addAmount('UNRESOLVED_SALE_REQUESTS',sale.unresolvedRequestedMinor);
    addAmount('UNRESOLVED_REFUND_REQUESTS',refund.unresolvedRefundRequestedMinor);
    addCount('REFUND_REVIEW_SALES',refund.refundReviewSaleCount);
    addAmount('EXCLUDED_CONFIRMED_REFUNDS',refund.excludedConfirmedRefundMinor);
    addAmount('EXCLUDED_UNRESOLVED_REFUNDS',refund.excludedUnresolvedRefundMinor);
    addCount('EXCLUDED_REVIEW_SALES',refund.excludedReviewSaleCount);
    return Object.freeze({currency,exceptions:Object.freeze(exceptions)});
  });
  return Object.freeze({unboundReservationCount,currencies:Object.freeze(currencies),
    hasReportExceptions:unboundReservationCount!=='0'||currencies.some(row=>row.exceptions.length>0),
    closingAllowed:false,financialAuthority:'NONE'});
}
