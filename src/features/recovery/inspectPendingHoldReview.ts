import {canonicalPosApiOrigin,type createPosApiClient,type SaleRecoveryReviewEntry} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope,type PosSessionSnapshot} from '../session/posSessionModel';
import type {HoldScope,HoldPending} from './createHoldReviewSubmission';

type Input=Readonly<{baseUrl:string;session:PosSessionSnapshot;merchantId:string;storeId:string}>;
type Dependencies=Readonly<{
  clientForOrigin:(origin:string)=>Pick<ReturnType<typeof createPosApiClient>,'context'|'saleRecoveryReviewStatus'>;
  read:(scope:HoldScope)=>Promise<HoldPending|null>;
  isCurrent:()=>boolean;
}>;
export type HoldRecoveryInspection=Readonly<{kind:'EMPTY'}>|Readonly<{kind:'FOUND';entry:SaleRecoveryReviewEntry}>;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function id(raw:string):string {
  if(typeof raw!=='string'||!UUID.test(raw))throw new Error('Invalid HOLD recovery identity');
  return raw.toLowerCase();
}
export function canInspectHoldRecovery(session:PosSessionSnapshot,merchantId:string,storeId:string){
  return sessionHasValidScope(session)&&session.context.merchants.some(m=>
    m.id.toLowerCase()===merchantId.toLowerCase()&&m.role==='OWNER'&&
    m.stores.some(s=>s.id.toLowerCase()===storeId.toLowerCase()));
}

/** Read-only restart inspection. A verified request does not alter the journal or release a sale. */
export async function inspectPendingHoldReview(input:Input,deps:Dependencies):Promise<HoldRecoveryInspection>{
  const {session}=input;
  const scope:HoldScope=Object.freeze({origin:canonicalPosApiOrigin(input.baseUrl),
    actorId:id(session.user.id),merchantId:id(input.merchantId),storeId:id(input.storeId)});
  const current=()=>{
    if(!deps.isCurrent()||!canInspectHoldRecovery(session,scope.merchantId,scope.storeId))
      throw new Error('HOLD recovery scope unavailable');
  };
  current();
  const client=deps.clientForOrigin(scope.origin);
  const verify=async()=>{
    current();
    const context=await client.context(session.accessToken);
    current();
    if(!canInspectHoldRecovery({...session,context},scope.merchantId,scope.storeId))
      throw new Error('HOLD recovery scope unavailable');
  };
  await verify();
  const pending=await deps.read(scope);
  current();
  if(pending===null)return {kind:'EMPTY'};
  const terminalId=id(pending.terminalId),clientTransactionId=id(pending.clientTransactionId),
    caseId=id(pending.caseId),requestId=id(pending.requestId),evidenceId=id(pending.evidenceId);
  const response=await client.saleRecoveryReviewStatus({accessToken:session.accessToken,
    merchantId:scope.merchantId,storeId:scope.storeId,terminalId,clientTransactionId,caseId,requestId});
  current();
  if(response.entry.ownRequest!==true||id(response.entry.requestId)!==requestId||
      id(response.entry.evidenceId)!==evidenceId||
      id(response.merchantId)!==scope.merchantId||id(response.storeId)!==scope.storeId||
      id(response.terminalId)!==terminalId||id(response.clientTransactionId)!==clientTransactionId||
      id(response.caseId)!==caseId)throw new Error('HOLD recovery mismatch');
  await verify();
  return {kind:'FOUND',entry:response.entry};
}
