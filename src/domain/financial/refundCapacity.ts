import {canonicalUuid,minorAmount,minorDecimal,sameCurrency,type CurrencyUnit} from '../sales/exactMoney.ts';
import {decodeSaleLifecycle,salePhase,type SaleLifecycle} from '../sales/saleLifecycle.ts';
import {decodeSplitTender,tenderSummary,type SplitTender} from '../sales/splitTender.ts';
import {dataArray} from '../strictSnapshot.ts';
import {decodeOriginalSaleBinding,financialConflict,projectionRecord,sameOriginalSaleBinding,strictBoolean,
  type OriginalSaleBinding} from './financialProjection.ts';

export type RefundOutcome='IN_FLIGHT'|'UNKNOWN'|'CONFIRMED'|'DECLINED';
export type RefundAttempt=Readonly<{
  id:string;originalTenderId:string;amountMinor:string;outcome:RefundOutcome;evidenceId:string|null;
}>;
export type RefundCapacity=Readonly<{
  binding:OriginalSaleBinding;original:SplitTender;attempts:readonly RefundAttempt[];
}>;
const outcomes:readonly string[]=['IN_FLIGHT','UNKNOWN','CONFIRMED','DECLINED'];

/** Structural replay of backend RefundLedger. No independent quote/payment authority. */
export function decodeRefundCapacity(value:unknown):RefundCapacity{
  const source=projectionRecord(value,['binding','original','attempts']);
  const binding=decodeOriginalSaleBinding(source.binding),original=decodeSplitTender(source.original);
  const rawAttempts=dataArray(source.attempts,100);
  if(!tenderSummary(original).fullyFunded||!sameCurrency(binding.currency,original.currency)||
      binding.grossMinor!==original.totalMinor)
    return financialConflict();
  const ids=new Set(original.attempts.map(attempt=>attempt.id));
  const evidence=new Set(original.attempts.map(attempt=>attempt.evidenceId).filter(id=>id!==null));
  const remaining=new Map(original.attempts.filter(attempt=>attempt.outcome==='CONFIRMED')
    .map(attempt=>[attempt.id,minorAmount(attempt.requestedMinor)]));
  const attempts=rawAttempts.map((raw,index):RefundAttempt=>{
    const row=projectionRecord(raw,['id','originalTenderId','amountMinor','outcome','evidenceId']);
    const id=canonicalUuid(row.id),originalTenderId=canonicalUuid(row.originalTenderId),amount=minorAmount(row.amountMinor);
    const capacity=remaining.get(originalTenderId);
    if(ids.has(id)||capacity===undefined||amount===0n||amount>capacity||!outcomes.includes(row.outcome as string))
      return financialConflict();
    ids.add(id);
    const unresolved=row.outcome==='IN_FLIGHT'||row.outcome==='UNKNOWN';
    let evidenceId:string|null=null;
    if(unresolved){
      if(index!==rawAttempts.length-1||row.evidenceId!==null)return financialConflict();
    }else{
      evidenceId=canonicalUuid(row.evidenceId);
      if(evidence.has(evidenceId))return financialConflict();
      evidence.add(evidenceId);
    }
    if(row.outcome!=='DECLINED')remaining.set(originalTenderId,capacity-amount);
    return Object.freeze({id,originalTenderId,amountMinor:minorDecimal(amount),outcome:row.outcome as RefundOutcome,evidenceId});
  });
  return Object.freeze({binding,original,attempts:Object.freeze(attempts)});
}

export function openRefundCapacity(binding:OriginalSaleBinding,original:SplitTender,
  lifecycle:SaleLifecycle,openCase:boolean):RefundCapacity{
  if(strictBoolean(openCase)||salePhase(decodeSaleLifecycle(lifecycle))!=='COMPLETE')return financialConflict();
  return decodeRefundCapacity({binding,original,attempts:[]});
}
export function matchesRefundOriginal(state:RefundCapacity,binding:OriginalSaleBinding,original:SplitTender):boolean{
  const current=decodeRefundCapacity(state);
  return sameOriginalSaleBinding(current.binding,binding)&&
    JSON.stringify(current.original)===JSON.stringify(decodeSplitTender(original));
}
export function refundCapacitySummary(state:RefundCapacity){
  const current=decodeRefundCapacity(state);
  const confirmed=current.attempts.reduce((sum,attempt)=>
    sum+(attempt.outcome==='CONFIRMED'?minorAmount(attempt.amountMinor):0n),0n);
  const retained=current.attempts.reduce((sum,attempt)=>
    sum+(attempt.outcome!=='DECLINED'?minorAmount(attempt.amountMinor):0n),0n);
  const byOriginalTender=current.original.attempts.filter(attempt=>attempt.outcome==='CONFIRMED').map(tender=>{
    const used=current.attempts.filter(attempt=>attempt.originalTenderId===tender.id&&attempt.outcome!=='DECLINED')
      .reduce((sum,attempt)=>sum+minorAmount(attempt.amountMinor),0n);
    return Object.freeze({originalTenderId:tender.id,unallocatedMinor:minorDecimal(minorAmount(tender.requestedMinor)-used)});
  });
  return Object.freeze({confirmedRefundMinor:minorDecimal(confirmed),reservedMinor:minorDecimal(retained),
    unallocatedMinor:minorDecimal(minorAmount(current.original.totalMinor)-retained),byOriginalTender:Object.freeze(byOriginalTender),
    hasOutstanding:current.attempts.some(attempt=>attempt.outcome==='IN_FLIGHT'||attempt.outcome==='UNKNOWN'),
    reconciliationRequired:current.attempts.some(attempt=>attempt.outcome==='UNKNOWN'),
    financialAuthority:'NONE' as const,automaticRetryAllowed:false as const});
}
/** Preview transition only; capacity does not grant permission or persist a refund. */
export function startRefundProjection(state:RefundCapacity,id:string,originalTenderId:string,
  unit:CurrencyUnit,amountMinor:string):RefundCapacity{
  const current=decodeRefundCapacity(state);
  if(!sameCurrency(current.original.currency,unit)||refundCapacitySummary(current).hasOutstanding)return financialConflict();
  return decodeRefundCapacity({...current,attempts:[...current.attempts,
    {id,originalTenderId,amountMinor,outcome:'IN_FLIGHT',evidenceId:null}]});
}
function outstanding(state:RefundCapacity,id:string):RefundAttempt{
  canonicalUuid(id);
  const last=state.attempts[state.attempts.length-1];
  if(!last||last.id!==id||(last.outcome!=='IN_FLIGHT'&&last.outcome!=='UNKNOWN'))return financialConflict();
  return last;
}
export function uncertainRefundProjection(state:RefundCapacity,id:string):RefundCapacity{
  const current=decodeRefundCapacity(state),last=outstanding(current,id);
  if(last.outcome!=='IN_FLIGHT')return financialConflict();
  return decodeRefundCapacity({...current,attempts:[...current.attempts.slice(0,-1),{...last,outcome:'UNKNOWN'}]});
}
/** Requires a future independent verification boundary; an evidence UUID is not proof. */
export function verifyRefundProjection(state:RefundCapacity,id:string,outcome:'CONFIRMED'|'DECLINED',
  unit:CurrencyUnit,observedMinor:string,evidenceId:string):RefundCapacity{
  const current=decodeRefundCapacity(state),last=outstanding(current,id);
  if((outcome!=='CONFIRMED'&&outcome!=='DECLINED')||!sameCurrency(current.original.currency,unit)||
      minorAmount(observedMinor)!==(outcome==='CONFIRMED'?minorAmount(last.amountMinor):0n))return financialConflict();
  return decodeRefundCapacity({...current,attempts:[...current.attempts.slice(0,-1),{...last,outcome,evidenceId}]});
}
