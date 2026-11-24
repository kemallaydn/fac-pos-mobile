import {canonicalPosApiOrigin,type createPosApiClient} from '../../infrastructure/http/PosApiClient';
import type {ScopedSaleRecoveryRead,SaleRecoveryState} from '../../infrastructure/sqlite/SaleRecoveryRead';
import {sessionHasValidScope,type PosSessionSnapshot} from '../session/posSessionModel';

type Input=Readonly<{
  baseUrl:string;session:PosSessionSnapshot;merchantId:string;storeId:string;terminalId:string;
}>;
type Dependencies=Readonly<{
  clientForOrigin:(origin:string)=>Pick<ReturnType<typeof createPosApiClient>,'context'|'eligibleTerminals'>;
  readDevice:()=>Promise<SaleRecoveryState>;
  prepare:(scope:ScopedSaleRecoveryRead)=>Promise<unknown>;
  isCurrent:()=>boolean;
}>;
export type SalePreparationState='IDLE'|'CHECKING'|'PREPARED'|'BLOCKED';
export type PreparedSale=Readonly<{state:'PREPARED';scope:ScopedSaleRecoveryRead;clientTransactionId:string}>;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function authorized(session:PosSessionSnapshot,merchantId:string,storeId:string){
  return sessionHasValidScope(session) && session.context.merchants.some(m=>
    m.id===merchantId && (m.role==='OWNER'||m.role==='MANAGER'||m.role==='CASHIER') &&
    m.stores.some(s=>s.id===storeId));
}

/**
 * Dormant application boundary. No production native mutation port or UI caller
 * exists yet. PREPARED denotes durable metadata only, never permission to charge.
 * Once a write is attempted, even a lost response is a blocking obligation.
 */
export function createSalePreparation(deps:Dependencies){
  let state:SalePreparationState='IDLE';
  return {
    getState:()=>state,
    async prepare(input:Input):Promise<PreparedSale>{
      if(state!=='IDLE')throw new Error('Sale preparation blocked');
      state='CHECKING';
      let attemptedWrite=false;
      const {session,merchantId,storeId,terminalId}=input;
      const requireCurrent=()=>{
        if(!deps.isCurrent() || !authorized(session,merchantId,storeId))
          throw new Error('Sale scope unavailable');
      };
      try{
        requireCurrent();
        const origin=canonicalPosApiOrigin(input.baseUrl);
        if([session.user.id,merchantId,storeId,terminalId].some(id=>typeof id!=='string'||!UUID.test(id)))
          throw new Error('Invalid sale scope');
        const client=deps.clientForOrigin(origin);
        const context=await client.context(session.accessToken);
        requireCurrent();
        if(!authorized({...session,context},merchantId,storeId))
          throw new Error('Sale scope unavailable');
        const eligible=await client.eligibleTerminals({accessToken:session.accessToken,merchantId,storeId});
        requireCurrent();
        if(!eligible.terminals.some(t=>t.id.toLowerCase()===terminalId.toLowerCase()))
          throw new Error('Sale terminal unavailable');
        let device:SaleRecoveryState;
        try{device=await deps.readDevice();}catch{
          state='BLOCKED';
          throw new Error('Local recovery unavailable');
        }
        requireCurrent();
        if(device!=='EMPTY'){
          state='BLOCKED';
          throw new Error('Local recovery obligation');
        }
        const scope=Object.freeze({origin,actorId:session.user.id.toLowerCase(),
          merchantId:merchantId.toLowerCase(),storeId:storeId.toLowerCase(),terminalId:terminalId.toLowerCase()});
        // EMPTY is only a hint; the native database must atomically refuse duplicate INSERT.
        attemptedWrite=true;
        const id=await deps.prepare(scope);
        requireCurrent();
        if(typeof id!=='string'||!UUID.test(id)||id!==id.toLowerCase())
          throw new Error('Preparation not verified');
        state='PREPARED';
        return Object.freeze({state:'PREPARED',scope,clientTransactionId:id});
      }catch(error){
        state=attemptedWrite||state==='BLOCKED'?'BLOCKED':'IDLE';
        throw error;
      }
    },
  };
}
