import {NativeModules,Platform} from 'react-native';
import {canonicalPosApiOrigin} from '../http/PosApiClient';
import type {HoldScope,HoldPending} from '../../features/recovery/createHoldReviewSubmission';

type NativeRead={pending(origin:string,actor:string,merchant:string,store:string):Promise<unknown>};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function id(value:unknown):string {
  if(typeof value!=='string'||!UUID.test(value))throw new Error('Invalid HOLD recovery identity');
  return value;
}

export function createHoldReviewRead(getNative:()=>NativeRead|undefined){
  return async(scope:HoldScope):Promise<HoldPending|null>=>{
    const native=getNative();
    if(!native||typeof native.pending!=='function')throw new Error('HOLD recovery unavailable');
    const origin=canonicalPosApiOrigin(scope.origin);
    if(origin!==scope.origin)throw new Error('Invalid HOLD recovery origin');
    const result=await native.pending(origin,id(scope.actorId),id(scope.merchantId),id(scope.storeId));
    if(result===null)return null;
    if(!result||typeof result!=='object'||Array.isArray(result)||Object.keys(result).length!==5)
      throw new Error('Invalid HOLD recovery record');
    const row=result as Record<string,unknown>;
    const keys=['terminalId','clientTransactionId','caseId','evidenceId','requestId'] as const;
    if(!keys.every(k=>Object.prototype.hasOwnProperty.call(row,k)))throw new Error('Invalid HOLD recovery record');
    return Object.freeze({terminalId:id(row.terminalId),clientTransactionId:id(row.clientTransactionId),
      caseId:id(row.caseId),evidenceId:id(row.evidenceId),requestId:id(row.requestId)});
  };
}
export const readPendingHoldReview=createHoldReviewRead(()=>Platform.OS==='android'?
  NativeModules.FacHoldReviewRead as NativeRead|undefined:undefined);
