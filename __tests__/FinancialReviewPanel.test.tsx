import React from 'react';
import {AppState} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import FinancialReviewPanel from '../src/features/session/FinancialReviewPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';
import {decisionRecovery} from '../src/infrastructure/sqlite/FinancialDecisionRecovery';

// RN Jest does not guarantee a foreground app at mount. Model it explicitly.
const originalAppState=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=originalAppState;});

jest.mock('../src/infrastructure/sqlite/FinancialDecisionRecovery',()=>({
  decisionRecovery:{pending:jest.fn(),prepare:jest.fn(),observe:jest.fn()},
}));
beforeEach(()=>{
  jest.mocked(decisionRecovery.pending).mockReset().mockResolvedValue(null);
  jest.mocked(decisionRecovery.prepare).mockReset().mockResolvedValue(undefined);
  jest.mocked(decisionRecovery.observe).mockReset().mockResolvedValue(undefined);
});

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const merchantId='47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const userId='d05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const session:PosSessionSnapshot={
  accessToken:'jwt-test',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:userId,displayName:'Operator'},
  context:{userId,merchants:[{id:merchantId,name:'Merchant',role:'OWNER',
    stores:[{id:storeId,name:'Store',code:'S'}]}]},
};
function component(snapshot:PosSessionSnapshot) {
  return <FinancialReviewPanel palette={getPosPalette('light')} baseUrl="https://pos.example.test"
    session={snapshot} merchantId={merchantId} storeId={storeId}/>;
}

test('owner explicitly loads and forbidden reload clears preview',async()=>{
  const requestedAt=new Date().toISOString(),expiresAt=new Date(Date.now()+300000).toISOString();
  const review=jest.fn().mockResolvedValueOnce({merchantId,storeId,page:0,hasNext:false,
    entries:[{requestId:userId,kind:'ITEM_REFUND',requestedAt,expiresAt,currency:'TRY',minorDigits:2,
      requestedAmountMinor:'9223372036854775807',lineCount:1,quantity:2}]})
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'));
  jest.mocked(createPosApiClient).mockReturnValue({financialReview:review} as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(component(session));});
  expect(review).not.toHaveBeenCalled();
  const load=()=>renderer.root.findAllByProps({testID:'financial-review-load'})
    .find(node=>typeof node.props.onPress==='function')!;
  await act(async()=>{load().props.onPress();});
  expect(review).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,page:0,limit:20});
  expect(renderer.root.findAllByProps({testID:'financial-review-amount'})[0].props.children)
    .toContain('92.233.720.368.547.758,07 TRY');
  await act(async()=>{load().props.onPress();});
  expect(renderer.root.findAllByProps({testID:'financial-request-'+userId})).toHaveLength(0);
  expect(renderer.root.findAllByProps({testID:'financial-review-notice'})[0].props.children).toContain('kapalı');
  act(()=>renderer.unmount());
});
test('manager, auditor and cashier cannot see or call review',async()=>{
  for(const role of ['MANAGER','AUDITOR','CASHIER'] as const){
    const other:PosSessionSnapshot={...session,context:{...session.context,
      merchants:session.context.merchants.map(m=>({...m,role}))}};
    jest.mocked(createPosApiClient).mockClear();
    let renderer!:ReactTestRenderer.ReactTestRenderer;
    await act(async()=>{renderer=ReactTestRenderer.create(component(other));});
    expect(renderer.toJSON()).toBeNull();
    expect(createPosApiClient).not.toHaveBeenCalled();
    act(()=>renderer.unmount());
  }
});

test('owner reviews detail and explicitly confirms rejection once',async()=>{
  const now=Date.now();
  const preview={requestId:userId,kind:'ITEM_REFUND',requestedAt:new Date(now).toISOString(),
    expiresAt:new Date(now+300000).toISOString(),currency:'TRY',minorDigits:2,
    requestedAmountMinor:'12000',lineCount:1,quantity:2};
  const review=jest.fn().mockResolvedValue({merchantId,storeId,page:0,hasNext:false,entries:[preview]});
  const detail=jest.fn().mockResolvedValue({merchantId,storeId,preview,lines:[
    {lineIndex:0,barcode:'001',stockCode:'STOCK-A',soldQuantity:3,requestedQuantity:2}]});
  const reject=jest.fn().mockResolvedValue({requestId:userId,duplicate:false});
  jest.mocked(createPosApiClient).mockReturnValue({financialReview:review,financialDetail:detail,
    rejectFinancialAction:reject} as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(component(session));});
  const button=(id:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onPress==='function')!;
  await act(async()=>{button('financial-review-load').props.onPress();});
  await act(async()=>{button('financial-detail-'+userId).props.onPress();});
  expect(detail).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,requestId:userId});
  expect(reject).not.toHaveBeenCalled();
  act(()=>{button('financial-reject-prepare').props.onPress();});
  expect(reject).not.toHaveBeenCalled();
  act(()=>{button('financial-reject-cancel').props.onPress();});
  expect(reject).not.toHaveBeenCalled();
  act(()=>{button('financial-reject-prepare').props.onPress();});
  await act(async()=>{button('financial-reject-confirm').props.onPress();});
  expect(reject).toHaveBeenCalledTimes(1);
  expect(decisionRecovery.prepare).toHaveBeenCalledWith({baseUrl:'https://pos.example.test',actorId:userId,merchantId,storeId},userId);
  expect(jest.mocked(decisionRecovery.prepare).mock.invocationCallOrder[0]).toBeLessThan(reject.mock.invocationCallOrder[0]);
  expect(reject).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,requestId:userId});
  expect(renderer.root.findAllByProps({testID:'financial-detail-result'})).toHaveLength(0);
  expect(renderer.root.findAllByProps({testID:'financial-review-notice'})[0].props.children).toContain('reddedildi');
  act(()=>renderer.unmount());
});

test('uncertain reject uses explicit GET recovery without repeating POST',async()=>{
  const now=Date.now();
  const preview={requestId:userId,kind:'LOCAL_CANCEL',requestedAt:new Date(now).toISOString(),
    expiresAt:new Date(now+300000).toISOString(),currency:'TRY',minorDigits:2,
    requestedAmountMinor:'0',lineCount:0,quantity:0};
  const review=jest.fn().mockResolvedValue({merchantId,storeId,page:0,hasNext:false,entries:[preview]});
  const detail=jest.fn().mockResolvedValue({merchantId,storeId,preview,lines:[]});
  const reject=jest.fn().mockRejectedValue(new PosApiFailure('NETWORK_UNAVAILABLE'));
  const decision=jest.fn().mockResolvedValueOnce({merchantId,storeId,requestId:userId,state:'PENDING'})
    .mockResolvedValueOnce({merchantId,storeId,requestId:userId,state:'REJECTED'});
  jest.mocked(createPosApiClient).mockReturnValue({financialReview:review,financialDetail:detail,
    rejectFinancialAction:reject,financialDecisionStatus:decision} as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(component(session));});
  const button=(id:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onPress==='function')!;
  await act(async()=>{button('financial-review-load').props.onPress();});
  await act(async()=>{button('financial-detail-'+userId).props.onPress();});
  act(()=>{button('financial-reject-prepare').props.onPress();});
  await act(async()=>{button('financial-reject-confirm').props.onPress();});
  expect(decision).not.toHaveBeenCalled();
  expect(button('financial-review-load').props.disabled).toBe(true);
  await act(async()=>{button('financial-status-check').props.onPress();});
  expect(decision).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,requestId:userId});
  expect(button('financial-review-load').props.disabled).toBe(true);
  await act(async()=>{button('financial-status-check').props.onPress();});
  expect(reject).toHaveBeenCalledTimes(1);
  expect(renderer.root.findAllByProps({testID:'financial-status-recovery'})).toHaveLength(0);
  expect(button('financial-review-load').props.disabled).toBe(false);
  expect(renderer.root.findAllByProps({testID:'financial-review-notice'})[0].props.children).toContain('doğruladı');
  act(()=>renderer.unmount());
});

test('history can rediscover and verify a decision on a fresh mount without POST',async()=>{
  const history=jest.fn().mockResolvedValue({merchantId,storeId,page:0,hasNext:false,entries:[{
    requestId:userId,kind:'LOCAL_CANCEL',requestedAt:new Date().toISOString(),state:'REJECTED'}]});
  const decision=jest.fn().mockResolvedValue({merchantId,storeId,requestId:userId,state:'REJECTED'});
  const reject=jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({financialHistory:history,financialDecisionStatus:decision,
    rejectFinancialAction:reject} as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(component(session));});
  const button=(id:string)=>renderer.root.findAllByProps({testID:id}).find(n=>typeof n.props.onPress==='function')!;
  expect(history).not.toHaveBeenCalled();
  await act(async()=>{button('financial-history-load').props.onPress();});
  expect(history).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,page:0,limit:20});
  await act(async()=>{button('financial-history-verify-'+userId).props.onPress();});
  expect(decision).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,requestId:userId});
  expect(renderer.root.findAllByProps({testID:'financial-history-verified'})[0].props.children).toContain('Reddedildi');
  expect(reject).not.toHaveBeenCalled();
  act(()=>renderer.unmount());
});

test('fresh mount restores unresolved request and only verifies by GET',async()=>{
  jest.mocked(decisionRecovery.pending).mockResolvedValue(userId);
  const decision=jest.fn().mockResolvedValue({merchantId,storeId,requestId:userId,state:'REJECTED'});
  const reject=jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({financialDecisionStatus:decision,
    rejectFinancialAction:reject} as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(component(session));});
  const button=(name:string)=>renderer.root.findAllByProps({testID:name}).find(n=>typeof n.props.onPress==='function')!;
  expect(button('financial-review-load').props.disabled).toBe(true);
  expect(decision).not.toHaveBeenCalled();
  await act(async()=>{button('financial-status-check').props.onPress();});
  expect(decisionRecovery.observe).toHaveBeenCalledWith({baseUrl:'https://pos.example.test',actorId:userId,merchantId,storeId},userId,'REJECTED');
  expect(reject).not.toHaveBeenCalled();
  expect(button('financial-review-load').props.disabled).toBe(false);
  act(()=>renderer.unmount());
});

test('storage preparation failure sends no rejection',async()=>{
  jest.mocked(decisionRecovery.prepare).mockRejectedValue(new Error('storage unavailable'));
  const now=Date.now();
  const preview={requestId:userId,kind:'LOCAL_CANCEL',requestedAt:new Date(now).toISOString(),
    expiresAt:new Date(now+300000).toISOString(),currency:'TRY',minorDigits:2,
    requestedAmountMinor:'0',lineCount:0,quantity:0};
  const review=jest.fn().mockResolvedValue({merchantId,storeId,page:0,hasNext:false,entries:[preview]});
  const detail=jest.fn().mockResolvedValue({merchantId,storeId,preview,lines:[]});
  const reject=jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({financialReview:review,financialDetail:detail,
    rejectFinancialAction:reject} as unknown as ReturnType<typeof createPosApiClient>);
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  await act(async()=>{renderer=ReactTestRenderer.create(component(session));});
  const button=(name:string)=>renderer.root.findAllByProps({testID:name}).find(n=>typeof n.props.onPress==='function')!;
  await act(async()=>{button('financial-review-load').props.onPress();});
  await act(async()=>{button('financial-detail-'+userId).props.onPress();});
  act(()=>{button('financial-reject-prepare').props.onPress();});
  await act(async()=>{button('financial-reject-confirm').props.onPress();});
  expect(reject).not.toHaveBeenCalled();
  expect(button('financial-recovery-reload')).toBeDefined();
  act(()=>renderer.unmount());
});
