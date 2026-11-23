import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import OwnDraftHistoryPanel from '../src/features/catalog/OwnDraftHistoryPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient, PosApiFailure, type IdentityDraftSnapshot} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot, PosStoreSelection} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const merchantId='47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const terminalId='3f3a7267-eb6d-47e1-a29b-a90c73c2c98a';
const userId='d05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const draftId='7824fb0d-f924-491d-9c75-92c546fbb936';
const line={barcode:'0869000000001',stockCode:'SKU-1',description:'Ürün',quantity:2};
const session:PosSessionSnapshot={
  accessToken:'jwt-history-test', accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:userId,displayName:'Kasiyer'},
  context:{userId,merchants:[{id:merchantId,name:'Market',role:'CASHIER',
    stores:[{id:storeId,name:'Merkez',code:'MERKEZ'}]}]},
};
const store:PosStoreSelection={merchantId,storeId,merchantName:'Market',storeName:'Merkez'};
const summary={draftId,version:3,itemCount:1,status:'UNPRICED' as const,
  updatedAt:'2026-11-21T12:00:00Z'};
const snapshot={draftId,version:3,status:'UNPRICED' as const,
  updatedAt:summary.updatedAt,merchantId,storeId,terminalId,items:[line]};

function render(
  lines:typeof line[]=[line],
  onRestore:(snapshot:IdentityDraftSnapshot)=>void=jest.fn(),
  onDeleted:(draftId:string)=>void=jest.fn(),
) {
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const component=(rows:typeof line[])=><OwnDraftHistoryPanel
    palette={getPosPalette('light')} baseUrl="https://pos.example.test"
    session={session} store={store} terminalId={terminalId}
    lines={rows} onRestore={onRestore} onDeleted={onDeleted}/>;
  act(()=>{renderer=ReactTestRenderer.create(component(lines));});
  const button=(id:string)=>renderer.root.findAllByProps({testID:id})
    .find(node=>typeof node.props.onPress==='function')!;
  return {renderer,button,onRestore,onDeleted,update:(next:typeof line[])=>{
    act(()=>renderer.update(component(next)));
  }};
}

test('lists only server-returned owned summaries and restores selected ID after confirmation',async()=>{
  const ownIdentityDraftHistory=jest.fn().mockResolvedValue({drafts:[summary]});
  const getIdentityDraft=jest.fn().mockResolvedValue(snapshot);
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory,getIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onRestore=jest.fn();
  const view=render([line],onRestore);
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  expect(ownIdentityDraftHistory).toHaveBeenCalledWith({
    accessToken:'jwt-history-test',merchantId,storeId,terminalId,limit:10,
  });
  expect(view.button('draft-history-row-'+draftId)).toBeDefined();
  act(()=>{view.button('draft-history-row-'+draftId).props.onPress();});
  expect(getIdentityDraft).not.toHaveBeenCalled();
  expect(onRestore).not.toHaveBeenCalled();
  await act(async()=>{view.button('draft-history-confirm').props.onPress();});
  expect(getIdentityDraft).toHaveBeenCalledWith({
    accessToken:'jwt-history-test',merchantId,storeId,terminalId,draftId,
  });
  expect(onRestore).toHaveBeenCalledTimes(1);
  expect(onRestore).toHaveBeenCalledWith(snapshot);
  expect(view.renderer.root.findAllByProps({testID:'draft-history-confirm'})).toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('empty history does not create a fake draft',async()=>{
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:jest.fn().mockResolvedValue({drafts:[]}),
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render([]);
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'draft-history-confirm'})).toHaveLength(0);
  expect(view.renderer.root.findByProps({testID:'draft-history-notice'}).props.children)
    .toContain('bulunamadı');
  act(()=>view.renderer.unmount());
});

test('changes in local basket invalidate old overwrite confirmation',async()=>{
  const getIdentityDraft=jest.fn().mockResolvedValue(snapshot);
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:jest.fn().mockResolvedValue({drafts:[summary]}),
    getIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onRestore=jest.fn();
  const view=render([line],onRestore);
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  act(()=>{view.button('draft-history-row-'+draftId).props.onPress();});
  view.update([{...line,quantity:5}]);
  expect(view.renderer.root.findAllByProps({testID:'draft-history-confirm'})).toHaveLength(0);
  expect(getIdentityDraft).not.toHaveBeenCalled();
  expect(onRestore).not.toHaveBeenCalled();
  act(()=>view.renderer.unmount());
});

test('if saved draft version changed since listing, decline stale overwrite',async()=>{
  const getIdentityDraft=jest.fn().mockResolvedValue({...snapshot,version:4});
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:jest.fn().mockResolvedValue({drafts:[summary]}),
    getIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onRestore=jest.fn();
  const view=render([line],onRestore);
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  act(()=>{view.button('draft-history-row-'+draftId).props.onPress();});
  await act(async()=>{view.button('draft-history-confirm').props.onPress();});
  expect(onRestore).not.toHaveBeenCalled();
  expect(view.renderer.root.findByProps({testID:'draft-history-notice'}).props.children)
    .toContain('değişti');
  act(()=>view.renderer.unmount());
});

test('destructive discard requires separate confirmation; 204 removes history only', async () => {
  const ownIdentityDraftHistory = jest.fn().mockResolvedValue({drafts:[summary]});
  const deleteIdentityDraft = jest.fn().mockResolvedValue(undefined);
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory,deleteIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onRestore = jest.fn();
  const onDeleted = jest.fn();
  const view = render([line], onRestore, onDeleted);
  await act(async () => {view.button('draft-history-load').props.onPress();});
  act(() => {view.button('draft-history-delete-'+draftId).props.onPress();});
  expect(deleteIdentityDraft).not.toHaveBeenCalled();
  expect(view.button('draft-history-delete-confirm')).toBeDefined();
  // A second tap before React commits must not dispatch a second DELETE.
  await act(async () => {
    const confirmation = view.button('draft-history-delete-confirm');
    confirmation.props.onPress();
    confirmation.props.onPress();
  });
  expect(deleteIdentityDraft).toHaveBeenCalledTimes(1);
  expect(deleteIdentityDraft).toHaveBeenCalledWith({
    accessToken:session.accessToken, merchantId,storeId,terminalId,draftId,expectedVersion:3,
  });
  expect(onDeleted).toHaveBeenCalledWith(draftId);
  expect(onRestore).not.toHaveBeenCalled();
  expect(view.renderer.root.findAllByProps({testID:'draft-history-row-'+draftId})).toHaveLength(0);
  expect(view.renderer.root.findByProps({testID:'draft-history-notice'}).props.children)
    .toContain('Sepet korundu');
  act(() => view.renderer.unmount());
});

test('ambiguous deletion never claims success or retries and requires history refresh', async () => {
  const deleteIdentityDraft = jest.fn().mockRejectedValue(new PosApiFailure('TIMEOUT'));
  const onDeleted = jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:jest.fn().mockResolvedValue({drafts:[summary]}),
    deleteIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render([line],jest.fn(),onDeleted);
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  act(()=>{view.button('draft-history-delete-'+draftId).props.onPress();});
  await act(async()=>{view.button('draft-history-delete-confirm').props.onPress();});
  expect(deleteIdentityDraft).toHaveBeenCalledTimes(1);
  expect(onDeleted).not.toHaveBeenCalled();
  expect(view.renderer.root.findAllByProps({testID:'draft-history-delete-confirm'})).toHaveLength(0);
  expect(view.renderer.root.findByProps({testID:'draft-history-notice'}).props.children)
    .toContain('belirsiz');
  act(()=>view.renderer.unmount());
});

test('basket change cancels unconfirmed deletion and cannot call backend', async () => {
  const deleteIdentityDraft=jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:jest.fn().mockResolvedValue({drafts:[summary]}),
    deleteIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render([line]);
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  act(()=>{view.button('draft-history-delete-'+draftId).props.onPress();});
  expect(view.button('draft-history-delete-confirm')).toBeDefined();
  view.update([{...line,quantity:8}]);
  expect(view.renderer.root.findAllByProps({testID:'draft-history-delete-confirm'})).toHaveLength(0);
  expect(deleteIdentityDraft).not.toHaveBeenCalled();
  act(()=>view.renderer.unmount());
});
