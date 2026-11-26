import {canonicalPosApiOrigin} from '../http/PosApiClient';
import {decodeStatusReadWork,requireStatusReadLease,statusReadId,statusReadTarget,workTarget,
  type StatusReadScope,type StatusReadTarget,type StatusReadWork} from '../../features/synchronization/statusReadOutboxModel';

type ScopeArgs=[string,string,string,string];
type LeaseArgs=[...ScopeArgs,string,string,string,number,string];
export type NativeStatusReadOutbox=Readonly<{
  enqueue:(...args:[...ScopeArgs,string,string,string,string|null,string|null,string|null])=>Promise<unknown>;
  claim:(...args:ScopeArgs)=>Promise<unknown>;
  observe:(...args:LeaseArgs)=>Promise<unknown>;
  defer:(...args:[...LeaseArgs,boolean])=>Promise<unknown>;
}>;
export type StatusReadJournal=Readonly<{
  enqueue:(scope:StatusReadScope,target:StatusReadTarget)=>Promise<StatusReadWork>;
  claim:(scope:StatusReadScope)=>Promise<StatusReadWork|null>;
  observe:(scope:StatusReadScope,work:StatusReadWork)=>Promise<void>;
  defer:(scope:StatusReadScope,work:StatusReadWork,manualReview:boolean)=>Promise<void>;
}>;
export function statusReadScopeArgs(scope:StatusReadScope):ScopeArgs {
  const origin=canonicalPosApiOrigin(scope.origin);
  if(origin!==scope.origin)throw new Error('Status work origin must be canonical');
  return [origin,statusReadId(scope.actorId),statusReadId(scope.merchantId),statusReadId(scope.storeId)];
}
function leaseArgs(scope:StatusReadScope,value:StatusReadWork):LeaseArgs {
  const work=requireStatusReadLease(value);
  return [...statusReadScopeArgs(scope),work.kind,work.intentId,work.referenceDigest,work.version,statusReadId(work.leaseToken)];
}

/** Explicit injected composition only. Missing storage never becomes an empty queue or a memory fallback. */
export function createStatusReadOutbox(getNative:()=>NativeStatusReadOutbox|undefined):StatusReadJournal {
  function native():NativeStatusReadOutbox {
    const port=getNative();
    if(!port||['enqueue','claim','observe','defer'].some(key=>typeof port[key as keyof NativeStatusReadOutbox]!=='function'))
      throw new Error('Durable status outbox unavailable');
    return port;
  }
  return {
    async enqueue(scope,target) {
      const expected=statusReadTarget(target);
      const row=decodeStatusReadWork(await native().enqueue(...statusReadScopeArgs(scope),expected.kind,
        expected.terminalId,expected.clientTransactionId,expected.kind==='HOLD_REVIEW_STATUS'?expected.caseId:null,
        expected.kind==='HOLD_REVIEW_STATUS'?expected.requestId:null,expected.kind==='HOLD_REVIEW_STATUS'?expected.evidenceId:null));
      if(JSON.stringify(workTarget(row))!==JSON.stringify(expected))throw new Error('Status work target changed');
      return row;
    },
    async claim(scope) {
      const value=await native().claim(...statusReadScopeArgs(scope));
      return value===null?null:requireStatusReadLease(value);
    },
    async observe(scope,work) {
      if(await native().observe(...leaseArgs(scope,work))!==true)throw new Error('Status read observation unconfirmed');
    },
    async defer(scope,work,manualReview) {
      if(typeof manualReview!=='boolean')throw new Error('Explicit status retry classification required');
      if(await native().defer(...leaseArgs(scope,work),manualReview)!==true)throw new Error('Status read scheduling unconfirmed');
    },
  };
}
