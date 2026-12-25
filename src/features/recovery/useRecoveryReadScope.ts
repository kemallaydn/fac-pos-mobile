import {useRef} from 'react';
import {sessionHasValidScope,type PosSessionSnapshot} from '../session/posSessionModel';

/** Memory-only identity for scoped existing recovery reads. No authorization grant. */
export function useRecoveryReadScope(session:PosSessionSnapshot,merchantId:string,storeId:string,baseUrl:string) {
  const role=session.context.merchants.find(m=>m.id===merchantId)?.role;
  const proposed={session,context:session.context,userId:session.user.id,
    bearer:session.accessToken,expiresAt:session.accessTokenExpiresAt,role,merchantId,storeId,baseUrl};
  const ref=useRef(proposed);
  const prior=ref.current;
  if(prior.session!==session||prior.context!==proposed.context||prior.userId!==proposed.userId||
      prior.bearer!==proposed.bearer||prior.expiresAt!==proposed.expiresAt||prior.role!==role||
      prior.merchantId!==merchantId||prior.storeId!==storeId||prior.baseUrl!==baseUrl)ref.current=proposed;
  const scope=ref.current;
  const current=()=>ref.current===scope&&sessionHasValidScope(session)&&
    session.context===scope.context&&session.user.id===scope.userId&&
    session.accessToken===scope.bearer&&session.accessTokenExpiresAt===scope.expiresAt&&
    session.context.merchants.some(m=>m.id===scope.merchantId&&m.role===scope.role&&m.stores.some(s=>s.id===scope.storeId));
  return {scope,current};
}
