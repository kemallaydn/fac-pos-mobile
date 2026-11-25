import {canonicalPosApiOrigin,type ReconciliationReviewReceipt,type ReconciliationReviewStatus,
  type ReconciliationReviewStatusQuery,type ReconciliationReviewSubmit,type CurrentPosContext,type SaleRecoveryReconciliation} from '../../infrastructure/http/PosApiClient';
import {sessionHasValidScope,type PosSessionSnapshot} from '../session/posSessionModel';

export type RequestScope=Readonly<{
  origin:string;actorId:string;merchantId:string;storeId:string;terminalId:string;clientTransactionId:string;caseId:string;
}>;
export type PreparedReviewRequest=Readonly<RequestScope & {evidenceId:string;requestId:string}>;
/** Native implementation must commit and verify an exact record before returning its ID.
 * No clear/retry method: an unresolved or unreadable record blocks submission. */
export type ReviewRequestJournalPort=Readonly<{
  pending(scope:RequestScope):Promise<PreparedReviewRequest|null>;
  prepare(scope:RequestScope,evidenceId:string):Promise<PreparedReviewRequest>;
}>;
type Ports=Readonly<{
  journal:ReviewRequestJournalPort;
  context(accessToken:string):Promise<CurrentPosContext>;
  reconciliation(input:Omit<ReconciliationReviewStatusQuery,'caseId'|'requestId'>):Promise<SaleRecoveryReconciliation>;
  submit(input:ReconciliationReviewSubmit):Promise<ReconciliationReviewReceipt>;
  status(input:ReconciliationReviewStatusQuery):Promise<ReconciliationReviewStatus>;
  isCurrent():boolean;
}>;
type Input=Readonly<{baseUrl:string;session:PosSessionSnapshot;merchantId:string;storeId:string;
  terminalId:string;clientTransactionId:string;caseId:string}>;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function scopeFor(input:Input):RequestScope {
  if(!sessionHasValidScope(input.session)||!input.session.context.merchants.some(m=>
      m.id===input.merchantId&&m.role==='OWNER'&&m.stores.some(s=>s.id===input.storeId)))
    throw new Error('Review request scope unavailable');
  const scope={origin:canonicalPosApiOrigin(input.baseUrl),actorId:input.session.user.id,
    merchantId:input.merchantId,storeId:input.storeId,terminalId:input.terminalId,
    clientTransactionId:input.clientTransactionId,caseId:input.caseId};
  if(Object.entries(scope).some(([key,value])=>key!=='origin'&&(typeof value!=='string'||!UUID.test(value))))
    throw new Error('Invalid review request scope');
  return scope;
}

function exact(record:PreparedReviewRequest,scope:RequestScope,evidenceId?:string):boolean {
  return !!record&&Object.keys(scope).every(key=>record[key as keyof RequestScope]===scope[key as keyof RequestScope])&&
    typeof record.requestId==='string'&&typeof record.evidenceId==='string'&&UUID.test(record.requestId)&&UUID.test(record.evidenceId)&&(evidenceId===undefined||record.evidenceId===evidenceId);
}

/** Dormant coordinator. Do not wire to UI until the durable native port is implemented.
 * Ambiguous preparation/dispatch never produces another request ID or automatic retry. */
export function createReconciliationRequestSubmission(input:Input,ports:Ports) {
  let inFlight=false;
  let blocked=false;
  function current(){return ports.isCurrent()&&sessionHasValidScope(input.session);}
  function assertCurrent(){if(!current())throw new Error('Review session changed');}
  async function verifyScope(scope:RequestScope) {
    assertCurrent();
    const context=await ports.context(input.session.accessToken);
    assertCurrent();
    if(!context||context.userId!==scope.actorId||!context.merchants.some(m=>
        m.id===scope.merchantId&&m.role==='OWNER'&&m.stores.some(s=>s.id===scope.storeId)))
      throw new Error('Current owner scope unavailable');
    const open=await ports.reconciliation({accessToken:input.session.accessToken,
      merchantId:scope.merchantId,storeId:scope.storeId,terminalId:scope.terminalId,
      clientTransactionId:scope.clientTransactionId});
    assertCurrent();
    if(!open||open.status!=='OPEN'||open.merchantId!==scope.merchantId||open.storeId!==scope.storeId||
        open.terminalId!==scope.terminalId||open.clientTransactionId!==scope.clientTransactionId||
        open.caseId!==scope.caseId)throw new Error('Current open case unavailable');
  }
  function params(record:PreparedReviewRequest){
    return {accessToken:input.session.accessToken,merchantId:record.merchantId,storeId:record.storeId,
      terminalId:record.terminalId,clientTransactionId:record.clientTransactionId,
      caseId:record.caseId,requestId:record.requestId};
  }
  return {
    async submit(evidenceId:string):Promise<ReconciliationReviewReceipt> {
      if(inFlight||blocked||typeof evidenceId!=='string'||!UUID.test(evidenceId))throw new Error('Review submission blocked');
      const scope=scopeFor(input);
      inFlight=true;
      try {
        assertCurrent();
        await verifyScope(scope);
        const pending=await ports.journal.pending(scope);
        if(pending!==null){blocked=true;throw new Error('Existing review request requires status inquiry');}
        assertCurrent();
        blocked=true;
        const prepared=await ports.journal.prepare(scope,evidenceId);
        if(!exact(prepared,scope,evidenceId))throw new Error('Review preparation not verified');
        assertCurrent();
        const persisted=await ports.journal.pending(scope);
        if(!persisted||!exact(persisted,scope,evidenceId)||persisted.requestId!==prepared.requestId)
          throw new Error('Review preparation not durable');
        assertCurrent();
        await verifyScope(scope);
        const receipt=await ports.submit({...params(prepared),evidenceId});
        assertCurrent();
        if(receipt.requestId!==prepared.requestId||receipt.evidenceId!==prepared.evidenceId||
            receipt.merchantId!==scope.merchantId||receipt.storeId!==scope.storeId||
            receipt.terminalId!==scope.terminalId||receipt.clientTransactionId!==scope.clientTransactionId||
            receipt.caseId!==scope.caseId)throw new Error('Review receipt mismatch');
        return receipt;
      } catch(error) {
        blocked=true;
        throw error;
      } finally {inFlight=false;}
    },
    async inspect():Promise<ReconciliationReviewStatus|null> {
      if(inFlight)throw new Error('Review request in progress');
      const scope=scopeFor(input);
      inFlight=true;
      try{
        assertCurrent();
        await verifyScope(scope);
        const record=await ports.journal.pending(scope);
        assertCurrent();
        if(record===null){
          if(blocked)throw new Error('Previously uncertain review request cannot be verified');
          return null;
        }
        blocked=true;
        if(!exact(record,scope))throw new Error('Review scope unavailable');
        const result=await ports.status(params(record));
        assertCurrent();
        if(result.entry.requestId!==record.requestId||result.entry.evidenceId!==record.evidenceId||
            result.entry.ownRequest!==true||result.merchantId!==scope.merchantId||result.storeId!==scope.storeId||
            result.terminalId!==scope.terminalId||result.clientTransactionId!==scope.clientTransactionId||
            result.caseId!==scope.caseId)throw new Error('Review status mismatch');
        return result;
      }catch(error){blocked=true;throw error;}finally{inFlight=false;}
    },
  };
}
