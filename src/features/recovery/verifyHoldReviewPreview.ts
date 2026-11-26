import {canonicalPosApiOrigin,type createPosApiClient,type SaleRecoveryReconciliation,
  type SaleRecoveryEvidenceEntry} from '../../infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../session/posSessionModel';
import type {HoldScope,HoldPending} from './createHoldReviewSubmission';
import {canInspectHoldRecovery} from './inspectPendingHoldReview';

export type HoldReviewPreview=Readonly<{handoff:SaleRecoveryReconciliation;entry:SaleRecoveryEvidenceEntry;
  page:number;limit:number}>;
type Input=Readonly<{origin:string;session:PosSessionSnapshot;merchantId:string;storeId:string;preview:HoldReviewPreview}>;
type Dependencies=Readonly<{
  client:Pick<ReturnType<typeof createPosApiClient>,'context'|'saleRecoveryReconciliation'|'saleRecoveryEvidence'>;
  read:(scope:HoldScope)=>Promise<HoldPending|null>;
  isCurrent:()=>boolean;
}>;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function id(value:string):string{
  if(typeof value!=='string'||!UUID.test(value))throw new Error('Invalid HOLD preview identity');
  return value.toLowerCase();
}

/** Read-only snapshot verification. Never grants submission or financial authority. */
export async function verifyHoldReviewPreview(input:Input,deps:Dependencies):Promise<void>{
  const {session,preview}=input;
  const origin=canonicalPosApiOrigin(input.origin);
  const scope={origin,actorId:id(session.user.id),merchantId:id(input.merchantId),storeId:id(input.storeId)};
  const current=()=>{
    if(!deps.isCurrent()||!canInspectHoldRecovery(session,scope.merchantId,scope.storeId))
      throw new Error('HOLD preview scope unavailable');
  };
  current();
  const {handoff,entry,page,limit}=preview;
  if(origin!==input.origin||id(handoff.merchantId)!==scope.merchantId||
      id(handoff.storeId)!==scope.storeId||handoff.status!=='OPEN'||entry.disposition!=='HOLD'||
      !Number.isInteger(page)||page<0||page>1000||!Number.isInteger(limit)||limit<1||limit>50)
    throw new Error('HOLD preview mismatch');
  const query={accessToken:session.accessToken,merchantId:scope.merchantId,storeId:scope.storeId,
    terminalId:id(handoff.terminalId),clientTransactionId:id(handoff.clientTransactionId)};
  const caseId=id(handoff.caseId),evidenceId=id(entry.evidenceId);
  const verifyOwner=async()=>{
    current();
    const context=await deps.client.context(session.accessToken);
    current();
    if(!canInspectHoldRecovery({...session,context},scope.merchantId,scope.storeId))
      throw new Error('HOLD preview scope unavailable');
  };
  await verifyOwner();
  if(await deps.read(scope)!==null)throw new Error('HOLD recovery required');
  current();
  const next=await deps.client.saleRecoveryReconciliation(query);
  current();
  if(next.status!=='OPEN'||id(next.caseId)!==caseId||id(next.merchantId)!==scope.merchantId||
      id(next.storeId)!==scope.storeId||id(next.terminalId)!==query.terminalId||
      id(next.clientTransactionId)!==query.clientTransactionId||next.reason!==handoff.reason||
      next.openedAt!==handoff.openedAt)throw new Error('HOLD case changed');
  const evidence=await deps.client.saleRecoveryEvidence({...query,caseId,page,limit});
  current();
  if(id(evidence.merchantId)!==scope.merchantId||id(evidence.storeId)!==scope.storeId||
      id(evidence.terminalId)!==query.terminalId||id(evidence.clientTransactionId)!==query.clientTransactionId||
      id(evidence.caseId)!==caseId||evidence.page!==page)throw new Error('HOLD evidence scope changed');
  const selected=evidence.entries.find(row=>id(row.evidenceId)===evidenceId);
  if(!selected||selected.disposition!=='HOLD'||selected.providerKind!==entry.providerKind||
      selected.observation!==entry.observation||selected.observedAt!==entry.observedAt||
      selected.recordedAt!==entry.recordedAt)throw new Error('HOLD evidence changed');
  await verifyOwner();
  if(await deps.read(scope)!==null)throw new Error('HOLD recovery required');
  current();
}
