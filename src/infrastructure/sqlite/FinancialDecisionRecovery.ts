import {NativeModules,Platform} from 'react-native';
import {canonicalPosApiOrigin} from '../http/PosApiClient';

export type DecisionRecoveryScope=Readonly<{
  baseUrl:string;actorId:string;merchantId:string;storeId:string;
}>;
type Observation='APPROVED'|'REJECTED'|'EXPIRED';
type NativeRecovery={
  pending(origin:string,actor:string,merchant:string,store:string):Promise<unknown>;
  prepare(origin:string,actor:string,merchant:string,store:string,request:string):Promise<unknown>;
  observe(origin:string,actor:string,merchant:string,store:string,request:string,state:Observation):Promise<unknown>;
};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function id(value:string):string {
  if(typeof value!=='string' || !UUID.test(value))throw new Error('Invalid recovery scope');
  return value.toLowerCase();
}
function args(scope:DecisionRecoveryScope):[string,string,string,string] {
  return [canonicalPosApiOrigin(scope.baseUrl),id(scope.actorId),id(scope.merchantId),id(scope.storeId)];
}

export function createDecisionRecovery(getNative:()=>NativeRecovery|undefined) {
  function native():NativeRecovery {
    const module=getNative();
    if(!module || typeof module.pending!=='function' ||
        typeof module.prepare!=='function' || typeof module.observe!=='function')
      throw new Error('Local recovery unavailable');
    return module;
  }
  return {
    async pending(scope:DecisionRecoveryScope):Promise<string|null> {
      const result=await native().pending(...args(scope));
      if(result===null)return null;
      if(typeof result!=='string')throw new Error('Invalid recovery response');
      return id(result);
    },
    async prepare(scope:DecisionRecoveryScope,requestId:string):Promise<void> {
      if(await native().prepare(...args(scope),id(requestId))!==true)
        throw new Error('Recovery preparation not confirmed');
    },
    async observe(scope:DecisionRecoveryScope,requestId:string,state:Observation):Promise<void> {
      if(state!=='REJECTED' && state!=='APPROVED' && state!=='EXPIRED')
        throw new Error('Nonterminal recovery observation');
      if(await native().observe(...args(scope),id(requestId),state)!==true)
        throw new Error('Recovery observation not confirmed');
    },
  };
}

export const decisionRecovery=createDecisionRecovery(()=>Platform.OS==='android'?
  NativeModules.FacFinancialDecisionRecovery as NativeRecovery|undefined:undefined);
