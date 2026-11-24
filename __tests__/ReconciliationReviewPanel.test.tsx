import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import ReconciliationReviewPanel from '../src/features/session/ReconciliationReviewPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));
const merchantId='47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const userId='d05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const caseId='7824fb0d-f924-491d-9c75-92c546fbb936';
const session:PosSessionSnapshot={
  accessToken:'jwt-test',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:userId,displayName:'Operator'},
  context:{userId,merchants:[{id:merchantId,name:'Merchant',role:'MANAGER',
    stores:[{id:storeId,name:'Store',code:'S'}]}]},
};
function component(snapshot:PosSessionSnapshot) {
  return <ReconciliationReviewPanel palette={getPosPalette('light')} baseUrl="https://pos.example.test"
    session={snapshot} merchantId={merchantId} storeId={storeId}/>;
}

test('manager explicitly loads metadata and later denied read removes records',async()=>{
  const review=jest.fn().mockResolvedValueOnce({merchantId,storeId,page:0,hasNext:false,
    entries:[{caseId,reason:'PAYMENT_UNCERTAIN',status:'OPEN',openedAt:'2026-11-24T10:00:00Z'}]})
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN'));
  jest.mocked(createPosApiClient).mockReturnValue(
    {reconciliationReview: review} as unknown as ReturnType<typeof createPosApiClient>,
  );
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(component(session));});
  const load=()=>renderer.root.findAllByProps({testID:'reconciliation-review-load'})
    .find(node=>typeof node.props.onPress==='function')!;
  expect(review).not.toHaveBeenCalled();
  await act(async()=>{load().props.onPress();});
  expect(review).toHaveBeenCalledWith({accessToken:'jwt-test',merchantId,storeId,page:0,limit:20});
  expect(renderer.root.findAllByProps({testID:'reconciliation-case-'+caseId}).length).toBeGreaterThan(0);
  await act(async()=>{load().props.onPress();});
  expect(renderer.root.findAllByProps({testID:'reconciliation-case-'+caseId})).toHaveLength(0);
  expect(renderer.root.findAllByProps({testID:'reconciliation-review-notice'})[0].props.children)
    .toContain('kapalı');
  act(()=>renderer.unmount());
});

test('cashier sees no review panel and sends no request',()=>{
  const cashier:PosSessionSnapshot={...session,context:{...session.context,
    merchants:session.context.merchants.map(m=>({...m,role:'CASHIER'}))}};
  jest.mocked(createPosApiClient).mockClear();
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  act(()=>{renderer=ReactTestRenderer.create(component(cashier));});
  expect(renderer.toJSON()).toBeNull();
  expect(createPosApiClient).not.toHaveBeenCalled();
  act(()=>renderer.unmount());
});
