import {NativeModules,Platform} from 'react-native';
import {canonicalPosApiOrigin} from '../http/PosApiClient';
import type {HoldScope,HoldPending} from '../../features/recovery/createHoldReviewSubmission';

type NativeRead={pending(origin:string,actor:string,merchant:string,store:string):Promise<unknown>};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function holdRecoveryId(value:unknown):string {
  if(typeof value!=='string'||!UUID.test(value))throw new Error('Invalid HOLD recovery identity');
  return value;
}

export function holdRecoveryScopeArgs(scope:HoldScope):[string,string,string,string] {
  const origin=canonicalPosApiOrigin(scope.origin);
  if(origin!==scope.origin)throw new Error('Invalid HOLD recovery origin');
  return [origin,holdRecoveryId(scope.actorId),holdRecoveryId(scope.merchantId),holdRecoveryId(scope.storeId)];
}

export function decodeHoldPending(result:unknown):HoldPending {
    if(!result||typeof result!=='object'||Array.isArray(result)||Object.keys(result).length!==5)
      throw new Error('Invalid HOLD recovery record');
    const row=result as Record<string,unknown>;
    const keys=['terminalId','clientTransactionId','caseId','evidenceId','requestId'] as const;
    if(!keys.every(k=>Object.prototype.hasOwnProperty.call(row,k)))throw new Error('Invalid HOLD recovery record');
    return Object.freeze({terminalId:holdRecoveryId(row.terminalId),clientTransactionId:holdRecoveryId(row.clientTransactionId),
      caseId:holdRecoveryId(row.caseId),evidenceId:holdRecoveryId(row.evidenceId),requestId:holdRecoveryId(row.requestId)});
}

export function createHoldReviewRead(getNative:()=>NativeRead|undefined){
  return async(scope:HoldScope):Promise<HoldPending|null>=>{
    const native=getNative();
    if(!native||typeof native.pending!=='function')throw new Error('HOLD recovery unavailable');
    const result=await native.pending(...holdRecoveryScopeArgs(scope));
    return result===null?null:decodeHoldPending(result);
  };
}
export const readPendingHoldReview=createHoldReviewRead(()=>Platform.OS==='android'?
  NativeModules.FacHoldReviewRead as NativeRead|undefined:undefined);
