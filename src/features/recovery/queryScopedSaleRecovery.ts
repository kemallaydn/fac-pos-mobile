import {canonicalPosApiOrigin,type createPosApiClient,type SaleRecoveryStatus} from '../../infrastructure/http/PosApiClient';
import type {ScopedSaleRecoveryRead} from '../../infrastructure/sqlite/SaleRecoveryRead';
import {sessionHasValidScope,type PosSessionSnapshot} from '../session/posSessionModel';

type Input = Readonly<{
  baseUrl: string; session: PosSessionSnapshot; merchantId: string; storeId: string; terminalId: string;
}>;
type Dependencies = Readonly<{
  client: Pick<ReturnType<typeof createPosApiClient>,'context'|'eligibleTerminals'|'saleRecoveryStatus'>;
  read: (scope: ScopedSaleRecoveryRead) => Promise<string|null>;
  isCurrent: () => boolean;
}>;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function authorized(session: PosSessionSnapshot, merchantId: string, storeId: string) {
  return sessionHasValidScope(session) && session.context.merchants.some(m =>
    m.id===merchantId && (m.role==='OWNER'||m.role==='MANAGER') && m.stores.some(s=>s.id===storeId));
}

/** Read-only recovery. No caller-supplied transaction ID and no payment or clearance authority. */
export async function queryScopedSaleRecovery(input:Input, deps:Dependencies):Promise<SaleRecoveryStatus|null> {
  const {session,merchantId,storeId,terminalId}=input;
  const origin=canonicalPosApiOrigin(input.baseUrl);
  const requireCurrent=()=>{
    if(!deps.isCurrent() || !authorized(session,merchantId,storeId))
      throw new Error('Recovery scope unavailable');
  };
  requireCurrent();
  if([session.user.id,merchantId,storeId,terminalId].some(id=>typeof id!=='string'||!UUID.test(id)))
    throw new Error('Invalid recovery scope');
  const context=await deps.client.context(session.accessToken);
  requireCurrent();
  if(!authorized({...session,context},merchantId,storeId))
    throw new Error('Recovery scope unavailable');
  const eligible=await deps.client.eligibleTerminals({accessToken:session.accessToken,merchantId,storeId});
  requireCurrent();
  if(!eligible.terminals.some(t=>t.id.toLowerCase()===terminalId.toLowerCase()))
    throw new Error('Recovery terminal unavailable');
  const clientTransactionId=await deps.read({origin,actorId:session.user.id,merchantId,storeId,terminalId});
  requireCurrent();
  if(clientTransactionId===null)return null;
  if(!UUID.test(clientTransactionId))throw new Error('Invalid recovery identity');
  const result=await deps.client.saleRecoveryStatus({
    accessToken:session.accessToken,merchantId,storeId,terminalId,clientTransactionId,
  });
  requireCurrent();
  return result;
}
