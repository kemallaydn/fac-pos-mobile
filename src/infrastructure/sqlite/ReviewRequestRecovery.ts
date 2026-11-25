import {canonicalPosApiOrigin} from '../http/PosApiClient';
import type {PreparedReviewRequest,RequestScope,ReviewRequestJournalPort} from '../../features/recovery/createReconciliationRequestSubmission';

type NativeRequestJournal=Readonly<{
  pending(origin:string,actor:string,merchant:string,store:string,terminal:string,transaction:string,caseId:string):Promise<unknown>;
  prepare(origin:string,actor:string,merchant:string,store:string,terminal:string,transaction:string,caseId:string,evidenceId:string):Promise<unknown>;
}>;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function id(value:unknown):string {
  if(typeof value!=='string'||!UUID.test(value))throw new Error('Invalid review request identity');
  return value;
}
function args(scope:RequestScope):[string,string,string,string,string,string,string] {
  const origin=canonicalPosApiOrigin(scope.origin);
  if(origin!==scope.origin)throw new Error('Invalid review request origin');
  return [origin,id(scope.actorId),id(scope.merchantId),id(scope.storeId),
    id(scope.terminalId),id(scope.clientTransactionId),id(scope.caseId)];
}
function decode(scope:RequestScope,result:unknown):PreparedReviewRequest {
  if(!result||typeof result!=='object'||Array.isArray(result)||
      Object.keys(result).length!==2||!Object.prototype.hasOwnProperty.call(result,'evidenceId')||!Object.prototype.hasOwnProperty.call(result,'requestId'))
    throw new Error('Invalid native review request response');
  const value=result as Record<string,unknown>;
  return {origin:scope.origin,actorId:scope.actorId,merchantId:scope.merchantId,storeId:scope.storeId,
    terminalId:scope.terminalId,clientTransactionId:scope.clientTransactionId,caseId:scope.caseId,
    evidenceId:id(value.evidenceId),requestId:id(value.requestId)};
}

/** Injected bridge only. No production singleton or registration while lifecycle policy is open. */
export function createReviewRequestRecovery(getNative:()=>NativeRequestJournal|undefined):ReviewRequestJournalPort {
  function native():NativeRequestJournal {
    const module=getNative();
    if(!module||typeof module.pending!=='function'||typeof module.prepare!=='function')
      throw new Error('Local review request recovery unavailable');
    return module;
  }
  return {
    async pending(scope){
      const result=await native().pending(...args(scope));
      return result===null?null:decode(scope,result);
    },
    async prepare(scope,evidenceId){
      const result=decode(scope,await native().prepare(...args(scope),id(evidenceId)));
      if(result.evidenceId!==evidenceId)throw new Error('Native evidence mismatch');
      return result;
    },
  };
}
