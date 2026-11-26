import {canonicalPosApiOrigin,type createPosApiClient,type SaleRecoveryReviewEntry,
  type SaleRecoveryReviewReceipt} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope,type PosSessionSnapshot} from '../session/posSessionModel';

export type HoldScope=Readonly<{origin:string;actorId:string;merchantId:string;storeId:string}>;
export type HoldTarget=Readonly<{terminalId:string;clientTransactionId:string;caseId:string;evidenceId:string}>;
export type HoldPending=HoldTarget & Readonly<{requestId:string}>;
type Input=Readonly<{baseUrl:string;session:PosSessionSnapshot;merchantId:string;storeId:string}>;
type SubmitInput=Input & Readonly<{target:HoldTarget;page:number;limit:number;confirmed:boolean}>;
type Journal=Readonly<{
  pending:(scope:HoldScope)=>Promise<HoldPending|null>;
  prepare:(scope:HoldScope,target:HoldTarget)=>Promise<HoldPending>;
  observe:(scope:HoldScope,pending:HoldPending)=>Promise<void>;
}>;
type Client=Pick<ReturnType<typeof createPosApiClient>,'context'|'saleRecoveryReconciliation'|
  'saleRecoveryEvidence'|'submitSaleRecoveryReview'|'saleRecoveryReviewStatus'>;
type Dependencies=Readonly<{clientForOrigin:(origin:string)=>Client;journal:Journal;isCurrent:()=>boolean}>;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TARGET_KEYS=['terminalId','clientTransactionId','caseId','evidenceId'] as const;
function id(value:string):string {
  if(typeof value!=='string'||!UUID.test(value))throw new Error('Invalid HOLD identity');
  return value.toLowerCase();
}
function targetOf(value:HoldTarget):HoldTarget {
  return Object.freeze({terminalId:id(value.terminalId),clientTransactionId:id(value.clientTransactionId),
    caseId:id(value.caseId),evidenceId:id(value.evidenceId)});
}
function pendingOf(value:HoldPending):HoldPending {
  if(!value||Object.keys(value).length!==5)throw new Error('Invalid HOLD recovery record');
  return Object.freeze({...targetOf(value),requestId:id(value.requestId)});
}
function sameTarget(a:HoldTarget,b:HoldTarget):boolean {
  return TARGET_KEYS.every(k=>a[k]===b[k]);
}
function samePending(a:HoldPending,b:HoldPending):boolean {
  return sameTarget(a,b)&&a.requestId===b.requestId;
}
function owner(session:PosSessionSnapshot,merchantId:string,storeId:string):boolean {
  return sessionHasValidScope(session)&&session.context.merchants.some(m=>
    m.id.toLowerCase()===merchantId&&m.role==='OWNER'&&m.stores.some(s=>s.id.toLowerCase()===storeId));
}

/** Dormant dependency-injected coordinator. No runtime UI or native mutation registration.
 * POST receipt is not enough to observe the journal. Recovery is GET-only, never retries.
 */
export function createHoldReviewSubmission(deps:Dependencies){
  let busy=false;
  let blocked=false;
  let boundScope:string|undefined;
  function begin(){
    if(busy)throw new Error('HOLD operation in progress');
    busy=true;
  }
  function environment(input:Input){
    const {session}=input;
    const scope=Object.freeze({origin:canonicalPosApiOrigin(input.baseUrl),
      actorId:id(session.user.id),merchantId:id(input.merchantId),storeId:id(input.storeId)});
    const requireCurrent=()=>{
      if(!deps.isCurrent()||!owner(session,scope.merchantId,scope.storeId))
        throw new Error('HOLD scope unavailable');
    };
    requireCurrent();
    const scopeKey=JSON.stringify(scope);
    if(boundScope!==undefined&&boundScope!==scopeKey)throw new Error('HOLD coordinator scope changed');
    boundScope=scopeKey;
    const client=deps.clientForOrigin(scope.origin);
    const verifyOwner=async()=>{
      requireCurrent();
      const context=await client.context(session.accessToken);
      requireCurrent();
      if(!owner({...session,context},scope.merchantId,scope.storeId))
        throw new Error('HOLD scope unavailable');
    };
    const query=(target:HoldTarget)=>({accessToken:session.accessToken,merchantId:scope.merchantId,
      storeId:scope.storeId,terminalId:target.terminalId,clientTransactionId:target.clientTransactionId,
      caseId:target.caseId});
    return {scope,client,requireCurrent,verifyOwner,query};
  }
  return {
    isBlocked:()=>blocked,
    async submit(input:SubmitInput):Promise<SaleRecoveryReviewReceipt>{
      if(blocked)throw new Error('HOLD recovery required');
      begin();
      try{
        if(input.confirmed!==true||!Number.isInteger(input.page)||input.page<0||input.page>1000||
            !Number.isInteger(input.limit)||input.limit<1||input.limit>50)
          throw new Error('Explicit HOLD confirmation required');
        const target=targetOf(input.target);
        const {scope,client,requireCurrent,verifyOwner,query}=environment(input);
        await verifyOwner();
        let existing:HoldPending|null;
        try{existing=await deps.journal.pending(scope);}catch(error){blocked=true;throw error;}
        requireCurrent();
        if(existing!==null){blocked=true;throw new Error('HOLD recovery required');}
        const q=query(target);
        const handoff=await client.saleRecoveryReconciliation({
          accessToken:q.accessToken,merchantId:q.merchantId,storeId:q.storeId,
          terminalId:q.terminalId,clientTransactionId:q.clientTransactionId,
        });
        requireCurrent();
        if(handoff.caseId.toLowerCase()!==target.caseId||handoff.status!=='OPEN')
          throw new Error('HOLD case unavailable');
        const evidence=await client.saleRecoveryEvidence({...q,page:input.page,limit:input.limit});
        requireCurrent();
        if(!evidence.entries.some(row=>row.evidenceId.toLowerCase()===target.evidenceId&&row.disposition==='HOLD'))
          throw new Error('HOLD evidence unavailable');
        await verifyOwner();
        // Latch before any durable write: a lost write response is an obligation.
        blocked=true;
        const prepared=pendingOf(await deps.journal.prepare(scope,target));
        requireCurrent();
        if(!sameTarget(prepared,target))throw new Error('HOLD target mismatch');
        const readback=await deps.journal.pending(scope);
        requireCurrent();
        if(!readback||!samePending(prepared,pendingOf(readback)))throw new Error('HOLD preparation unavailable');
        await verifyOwner();
        const receipt=await client.submitSaleRecoveryReview({...q,evidenceId:target.evidenceId,
          requestId:prepared.requestId});
        requireCurrent();
        // Keep blocked, even for a successful receipt. Explicit GET recovery is required.
        return receipt;
      }finally{busy=false;}
    },
    async recover(input:Input):Promise<SaleRecoveryReviewEntry|null>{
      begin();
      try{
        const {scope,client,requireCurrent,verifyOwner,query}=environment(input);
        await verifyOwner();
        let stored:HoldPending|null;
        try{stored=await deps.journal.pending(scope);}catch(error){blocked=true;throw error;}
        requireCurrent();
        if(stored===null){
          if(blocked)throw new Error('HOLD obligation unavailable');
          return null;
        }
        blocked=true;
        const pending=pendingOf(stored);
        const response=await client.saleRecoveryReviewStatus({...query(pending),requestId:pending.requestId});
        requireCurrent();
        if(response.entry.ownRequest!==true||response.entry.requestId.toLowerCase()!==pending.requestId||
            response.entry.evidenceId.toLowerCase()!==pending.evidenceId)
          throw new Error('HOLD observation mismatch');
        await verifyOwner();
        await deps.journal.observe(scope,pending);
        requireCurrent();
        blocked=false;
        return response.entry;
      }finally{busy=false;}
    },
  };
}
