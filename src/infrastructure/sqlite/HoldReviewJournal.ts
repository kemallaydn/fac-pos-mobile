import type {HoldScope,HoldTarget,HoldPending} from '../../features/recovery/createHoldReviewSubmission';
import {decodeHoldPending,holdRecoveryId,holdRecoveryScopeArgs} from './HoldReviewRead';

type ScopeArgs=[string,string,string,string];
type TargetArgs=[string,string,string,string];
export type NativeHoldJournal=Readonly<{
  pending:(...args:ScopeArgs)=>Promise<unknown>;
  prepare:(...args:[...ScopeArgs,...TargetArgs])=>Promise<unknown>;
  observe:(...args:[...ScopeArgs,...TargetArgs,string])=>Promise<unknown>;
}>;
function targetArgs(target:HoldTarget):TargetArgs{
  return [holdRecoveryId(target.terminalId),holdRecoveryId(target.clientTransactionId),
    holdRecoveryId(target.caseId),holdRecoveryId(target.evidenceId)];
}
function equalTarget(a:HoldTarget,b:HoldTarget):boolean{
  return a.terminalId===b.terminalId&&a.clientTransactionId===b.clientTransactionId&&
    a.caseId===b.caseId&&a.evidenceId===b.evidenceId;
}

/** Explicit injection only: never resolves an unverified NativeModules mutation port. */
export function createHoldReviewJournal(getNative:()=>NativeHoldJournal|undefined){
  function native():NativeHoldJournal{
    const module=getNative();
    if(!module||typeof module.pending!=='function'||typeof module.prepare!=='function'||
        typeof module.observe!=='function')throw new Error('HOLD journal unavailable');
    return module;
  }
  return {
    async pending(scope:HoldScope):Promise<HoldPending|null>{
      const result=await native().pending(...holdRecoveryScopeArgs(scope));
      return result===null?null:decodeHoldPending(result);
    },
    async prepare(scope:HoldScope,target:HoldTarget):Promise<HoldPending>{
      const args=targetArgs(target);
      const expected={terminalId:args[0],clientTransactionId:args[1],caseId:args[2],evidenceId:args[3]};
      const result=decodeHoldPending(await native().prepare(...holdRecoveryScopeArgs(scope),...args));
      if(!equalTarget(result,expected))throw new Error('HOLD journal target mismatch');
      return result;
    },
    async observe(scope:HoldScope,pending:HoldPending):Promise<void>{
      if(await native().observe(...holdRecoveryScopeArgs(scope),...targetArgs(pending),
        holdRecoveryId(pending.requestId))!==true)throw new Error('HOLD observation unconfirmed');
    },
  };
}
