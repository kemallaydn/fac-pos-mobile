import {decodeSaleLifecycle,salePhase,type SaleLifecycle} from '../sales/saleLifecycle.ts';
import {decodeSplitTender,tenderSummary,type SplitTender} from '../sales/splitTender.ts';
import {strictBoolean} from './financialProjection.ts';

export type CancellationDecision='LOCAL_CANCEL'|'VOID_REVIEW_REQUIRED'|'REFUND_REVIEW_REQUIRED'|'RECONCILIATION_REQUIRED';
export type CancellationPreview=Readonly<{
  decision:CancellationDecision;financialAuthority:'NONE';localMutationAllowed:false;providerActionAllowed:false;
}>;
/** Exact SaleCancellationPolicy classification; current server admission is still required. */
export function assessCancellation(funding:SplitTender,lifecycle:SaleLifecycle,
  sealed:boolean,openCase:boolean,hasRefundHistory:boolean):CancellationPreview{
  const paid=decodeSplitTender(funding),summary=tenderSummary(paid);
  const phase=salePhase(decodeSaleLifecycle(lifecycle));
  strictBoolean(sealed);strictBoolean(openCase);strictBoolean(hasRefundHistory);
  const result=(decision:CancellationDecision):CancellationPreview=>Object.freeze({decision,
    financialAuthority:'NONE',localMutationAllowed:false,providerActionAllowed:false});
  if(openCase||summary.hasOutstanding||phase==='RECONCILIATION_REQUIRED')return result('RECONCILIATION_REQUIRED');
  if(sealed&&summary.fullyFunded&&phase==='COMPLETE')return result('REFUND_REVIEW_REQUIRED');
  if(hasRefundHistory||sealed||phase!=='AWAITING_PAYMENT')return result('RECONCILIATION_REQUIRED');
  if(summary.confirmedMinor==='0'&&paid.attempts.every(attempt=>attempt.outcome==='DECLINED'))return result('LOCAL_CANCEL');
  const confirmed=paid.attempts.filter(attempt=>attempt.outcome==='CONFIRMED');
  if(summary.fullyFunded&&confirmed.length===1&&confirmed[0].method==='CARD')return result('VOID_REVIEW_REQUIRED');
  return result('RECONCILIATION_REQUIRED');
}
