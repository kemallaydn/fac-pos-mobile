import {canonicalPosApiOrigin,PosApiFailure,type createPosApiClient,type SaleRecoveryStatus,
  type SaleRecoveryReviewStatus} from '../../infrastructure/http/PosApiClient';
import type {StatusReadJournal} from '../../infrastructure/sqlite/StatusReadOutbox';
import {sessionHasValidScope,type PosSessionSnapshot} from '../session/posSessionModel';
import {decodeStatusReadWork,requireStatusReadLease,statusReadId,statusReadTarget,workTarget,
  type StatusReadScope,type StatusReadTarget} from './statusReadOutboxModel';

type Input=Readonly<{baseUrl:string;session:PosSessionSnapshot;merchantId:string;storeId:string}>;
type Client=Pick<ReturnType<typeof createPosApiClient>,'context'|'saleRecoveryStatus'|'saleRecoveryReviewStatus'>;
type Dependencies=Readonly<{clientForOrigin:(origin:string)=>Client;journal:StatusReadJournal;isCurrent:()=>boolean}>;
export type StatusReadResult='IDLE'|'READ_OBSERVED'|'RETRY_SCHEDULED'|'MANUAL_REVIEW';

function authorized(session:PosSessionSnapshot,scope:StatusReadScope,kind?:StatusReadTarget['kind']):boolean {
  return sessionHasValidScope(session)&&session.user.id.toLowerCase()===scope.actorId&&session.context.merchants.some(m=>
    m.id.toLowerCase()===scope.merchantId&&(m.role==='OWNER'||(kind!=='HOLD_REVIEW_STATUS'&&m.role==='MANAGER'))&&
    m.stores.some(s=>s.id.toLowerCase()===scope.storeId));
}
function transient(error:unknown):boolean {
  return error instanceof PosApiFailure&&(error.kind==='NETWORK_UNAVAILABLE'||error.kind==='TIMEOUT'||
    (error.kind==='HTTP_ERROR'&&(error.status===408||error.status===429||
      (error.status!==undefined&&error.status>=500&&error.status<=599))));
}
function exactObservation(scope:StatusReadScope,target:StatusReadTarget,value:SaleRecoveryStatus|SaleRecoveryReviewStatus) {
  if(value.merchantId.toLowerCase()!==scope.merchantId||value.storeId.toLowerCase()!==scope.storeId||
      value.terminalId.toLowerCase()!==target.terminalId||value.clientTransactionId.toLowerCase()!==target.clientTransactionId)
    throw new Error('Status observation scope changed');
  if(target.kind==='HOLD_REVIEW_STATUS') {
    const response=value as SaleRecoveryReviewStatus;
    if(response.caseId.toLowerCase()!==target.caseId||response.entry.ownRequest!==true||
        response.entry.requestId.toLowerCase()!==target.requestId||response.entry.evidenceId.toLowerCase()!==target.evidenceId)
      throw new Error('HOLD status observation changed');
  }else {
    const response=value as SaleRecoveryStatus;
    if(['quoteBound','tenderJournalPresent','lifecycleJournalPresent','localCancellationRecorded','openReconciliation']
      .some(key=>typeof response[key as keyof SaleRecoveryStatus]!=='boolean'))throw new Error('Invalid sale metadata');
  }
}

/** Dormant GET-only worker. The caller must bind isCurrent to foreground/session generation.
 * One explicit invocation handles at most one leased read. No scheduler, mutation transport or source-journal clearance.
 */
export function createStatusReadWorker(deps:Dependencies) {
  let busy=false;
  let bound:string|undefined;
  function begin() { if(busy)throw new Error('Status work in progress'); busy=true; }
  function environment(input:Input) {
    const session=input.session;
    const scope=Object.freeze({origin:canonicalPosApiOrigin(input.baseUrl),actorId:statusReadId(session.user.id.toLowerCase()),
      merchantId:statusReadId(input.merchantId.toLowerCase()),storeId:statusReadId(input.storeId.toLowerCase())});
    const current=()=>{
      if(!deps.isCurrent()||!authorized(session,scope))throw new Error('Status work session unavailable');
    };
    current();
    const binding=JSON.stringify(scope);
    if(bound!==undefined&&bound!==binding)throw new Error('Status worker scope changed');
    bound=binding;
    const client=deps.clientForOrigin(scope.origin);
    const verify=async(kind?:StatusReadTarget['kind'])=>{
      current();
      const context=await client.context(session.accessToken);
      current();
      if(!authorized({...session,context},scope,kind))throw new Error('Status work permission unavailable');
    };
    return {session,scope,client,current,verify};
  }
  return {
    async enqueue(input:Input,target:StatusReadTarget) {
      begin();
      try {
        const expected=statusReadTarget(target);
        const {scope,current,verify}=environment(input);
        await verify(expected.kind);
        const work=decodeStatusReadWork(await deps.journal.enqueue(scope,expected));
        current();
        if(JSON.stringify(workTarget(work))!==JSON.stringify(expected))throw new Error('Status work target changed');
        return work;
      }finally{busy=false;}
    },
    async runOne(input:Input):Promise<StatusReadResult> {
      begin();
      try {
        const {session,scope,client,current,verify}=environment(input);
        await verify();
        const claimed=await deps.journal.claim(scope);
        current();
        if(claimed===null)return 'IDLE';
        const work=requireStatusReadLease(claimed),target=workTarget(work);
        const query={accessToken:session.accessToken,merchantId:scope.merchantId,storeId:scope.storeId,
          terminalId:target.terminalId,clientTransactionId:target.clientTransactionId};
        try {
          await verify(target.kind);
          const observation=target.kind==='SALE_STATUS'?await client.saleRecoveryStatus(query):
            await client.saleRecoveryReviewStatus({...query,caseId:target.caseId,requestId:target.requestId});
          current();
          exactObservation(scope,target,observation);
          await verify(target.kind);
        }catch(error) {
          // Session/generation loss leaves the lease untouched for conservative restart recovery.
          current();
          const manual=!transient(error)||work.attempts>=5;
          await deps.journal.defer(scope,work,manual);
          current();
          return manual?'MANUAL_REVIEW':'RETRY_SCHEDULED';
        }
        // A lost native observation acknowledgement must not enter a second transition or retry here.
        await deps.journal.observe(scope,work);
        current();
        return 'READ_OBSERVED';
      }finally{busy=false;}
    },
  };
}
