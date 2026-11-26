import {canonicalUuid,minorAmount,minorDecimal} from '../sales/exactMoney.ts';
import {decodeSaleLifecycle,salePhase,type SaleLifecycle} from '../sales/saleLifecycle.ts';
import {dataArray} from '../strictSnapshot.ts';
import {decodeRefundCapacity,type RefundCapacity} from './refundCapacity.ts';
import {decodeOriginalSaleBinding,decodeArchivedAmounts,financialConflict,projectionRecord,
  sameOriginalSaleBinding,strictBoolean,type OriginalSaleBinding,type ArchivedAmounts} from './financialProjection.ts';

export type FiscalReceiptIntentProjection=Readonly<{
  binding:OriginalSaleBinding;eventId:string;expectedVersion:2|3;duplicate:boolean;
}>;
export type ReceiptNextStep='NOT_READY'|'PREPARATION_REVIEW_REQUIRED'|'VERIFY_EXISTING_INTENT'|
  'ISSUANCE_RECORDED'|'RECONCILIATION_REQUIRED';

/** No fiscal/print dispatch can be derived from a preparation or duplicate receipt. */
export function fiscalReceiptPreview(binding:OriginalSaleBinding,lifecycle:SaleLifecycle,
  intent:FiscalReceiptIntentProjection|null,openCase:boolean){
  const original=decodeOriginalSaleBinding(binding),state=decodeSaleLifecycle(lifecycle),phase=salePhase(state);
  strictBoolean(openCase);
  let duplicate:boolean|null=null;
  if(intent!==null){
    const value=projectionRecord(intent,['binding','eventId','expectedVersion','duplicate']);
    canonicalUuid(value.eventId);
    if(!sameOriginalSaleBinding(original,decodeOriginalSaleBinding(value.binding))||
        (value.expectedVersion!==2&&value.expectedVersion!==3))return financialConflict();
    duplicate=strictBoolean(value.duplicate);
  }
  let nextStep:ReceiptNextStep='NOT_READY';
  if(openCase||phase==='RECONCILIATION_REQUIRED'||
      (intent===null&&state.receipt!=='NOT_STARTED')||
      (intent!==null&&state.receipt==='NOT_STARTED'))nextStep='RECONCILIATION_REQUIRED';
  else if(state.receipt==='IN_FLIGHT')nextStep='VERIFY_EXISTING_INTENT';
  else if(state.receipt==='CONFIRMED')nextStep='ISSUANCE_RECORDED';
  else if(phase==='AWAITING_RECEIPT')nextStep='PREPARATION_REVIEW_REQUIRED';
  return Object.freeze({nextStep,duplicate,financialAuthority:'NONE' as const,
    dispatchAllowed:false as const,reprintAllowed:false as const,physicalPrintVerified:false as const});
}

export type StockInspectionProjection=Readonly<{lineIndex:number;quantity:number;amounts:ArchivedAmounts}>;
/** Archived server-derived item allocations; not a client request to calculate tax or return stock. */
export type RefundFollowupProjection=Readonly<{
  allocationMode:'ITEM';binding:OriginalSaleBinding;refundId:string;intentId:string;actorId:string;
  startVersion:number;confirmedVersion:number;correction:ArchivedAmounts;
  inspections:readonly StockInspectionProjection[];duplicate:boolean;
}>;
function eventVersion(value:unknown):number{
  if(typeof value!=='number'||!Number.isInteger(value)||value<1||value>2_147_483_647)return financialConflict();
  return value;
}
export function decodeRefundFollowup(value:unknown):RefundFollowupProjection{
  const source=projectionRecord(value,['allocationMode','binding','refundId','intentId','actorId','startVersion','confirmedVersion',
    'correction','inspections','duplicate']);
  if(source.allocationMode!=='ITEM')return financialConflict();
  const binding=decodeOriginalSaleBinding(source.binding),correction=decodeArchivedAmounts(source.correction);
  const startVersion=eventVersion(source.startVersion),confirmedVersion=eventVersion(source.confirmedVersion);
  const rawInspections=dataArray(source.inspections,500);
  if(confirmedVersion<=startVersion||minorAmount(correction.grossMinor)===0n||rawInspections.length===0)
    return financialConflict();
  let previous=-1,net=0n,tax=0n,gross=0n;
  const inspections=rawInspections.map((raw):StockInspectionProjection=>{
    const line=projectionRecord(raw,['lineIndex','quantity','amounts']);
    if(typeof line.lineIndex!=='number'||!Number.isInteger(line.lineIndex)||line.lineIndex<=previous||line.lineIndex>499||
        typeof line.quantity!=='number'||!Number.isInteger(line.quantity)||line.quantity<1||line.quantity>100_000)
      return financialConflict();
    previous=line.lineIndex;
    const amounts=decodeArchivedAmounts(line.amounts);
    net+=minorAmount(amounts.netMinor);tax+=minorAmount(amounts.taxMinor);gross+=minorAmount(amounts.grossMinor);
    return Object.freeze({lineIndex:line.lineIndex,quantity:line.quantity,amounts});
  });
  if(minorDecimal(net)!==correction.netMinor||minorDecimal(tax)!==correction.taxMinor||
      minorDecimal(gross)!==correction.grossMinor)return financialConflict();
  return Object.freeze({allocationMode:'ITEM',binding,refundId:canonicalUuid(source.refundId),intentId:canonicalUuid(source.intentId),
    actorId:canonicalUuid(source.actorId),startVersion,confirmedVersion,correction,
    inspections:Object.freeze(inspections),duplicate:strictBoolean(source.duplicate)});
}

/** A confirmed monetary refund alone cannot be reinterpreted as item/fiscal history. */
export function refundFollowupPreview(ledger:RefundCapacity,projection:RefundFollowupProjection){
  const current=decodeRefundCapacity(ledger),followup=decodeRefundFollowup(projection);
  if(!sameOriginalSaleBinding(current.binding,followup.binding))return financialConflict();
  const refund=current.attempts.find(attempt=>attempt.id===followup.refundId);
  if(!refund||refund.outcome!=='CONFIRMED'||refund.amountMinor!==followup.correction.grossMinor)return financialConflict();
  return Object.freeze({followup,financialAuthority:'NONE' as const,
    fiscalCorrectionRequired:true as const,stockInspectionRequired:true as const,
    fiscalIssueAllowed:false as const,stockMovementAllowed:false as const,automaticRetryAllowed:false as const});
}

/** Mirrors exact immutable replay identity; duplicate never grants another effect. */
export function sameRefundFollowup(previous:RefundFollowupProjection,next:RefundFollowupProjection):boolean{
  const first=decodeRefundFollowup(previous),second=decodeRefundFollowup(next);
  return JSON.stringify({...first,duplicate:false})===JSON.stringify({...second,duplicate:false});
}
