import React from 'react';
import {AppState} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import OwnDraftHistoryPanel from '../src/features/catalog/OwnDraftHistoryPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient, PosApiFailure, type IdentityDraftSnapshot} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot, PosStoreSelection} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const initialAppState = AppState.currentState;
beforeEach(() => { AppState.currentState = 'active'; });
afterEach(() => { AppState.currentState = initialAppState; });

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
  scheme:'light'|'dark'='light',
) {
  let renderer!:ReactTestRenderer.ReactTestRenderer;
  const component=(rows:typeof line[])=><OwnDraftHistoryPanel
    palette={getPosPalette(scheme)} baseUrl="https://pos.example.test"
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
  expect(getIdentityDraft).toHaveBeenCalledTimes(1);
  expect(onRestore).not.toHaveBeenCalled();
  expect(view.renderer.root.findAllByProps({testID:'draft-history-restore-preview'}).length)
    .toBeGreaterThan(0);
  await act(async()=>{view.button('draft-history-preview-apply').props.onPress();});
  expect(getIdentityDraft).toHaveBeenCalledTimes(2);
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

test('preview shows added/removed/quantity and product identity differences before overwrite',async()=>{
  const local=[
    {...line,quantity:2},
    {barcode:'0869000000002',stockCode:'S-2',description:'Silinecek',quantity:4},
    {barcode:'0869000000003',stockCode:'S-3',description:'Değişen kimlik',quantity:5},
  ];
  const restored={
    ...snapshot,items:[
      {...line,quantity:7},
      {barcode:'0869000000003',stockCode:'S-NEW',description:'Yeni kimlik',quantity:5},
      {barcode:'0869000000004',stockCode:'S-4',description:'Yeni ürün',quantity:1},
    ],
  };
  const summary3={...summary,itemCount:3};
  const getIdentityDraft=jest.fn().mockResolvedValue(restored);
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:jest.fn().mockResolvedValue({drafts:[summary3]}),
    getIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onRestore=jest.fn();
  const view=render(local,onRestore);
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  act(()=>{view.button('draft-history-row-'+draftId).props.onPress();});
  await act(async()=>{view.button('draft-history-confirm').props.onPress();});
  expect(onRestore).not.toHaveBeenCalled();
  const summaryText=view.renderer.root.findByProps({
    testID:'draft-history-restore-summary',
  }).props.children;
  expect(summaryText).toContain('Eklenecek: 1');
  expect(summaryText).toContain('Çıkarılacak: 1');
  expect(summaryText).toContain('Miktarı değişecek: 1');
  expect(summaryText).toContain('Ürün kimliği farklı: 1');
  expect(view.renderer.root.findAllByProps({
    testID:'draft-history-restore-change-0869000000004',
  }).length).toBeGreaterThan(0);
  expect(view.renderer.root.findAllByProps({
    testID:'draft-history-restore-change-0869000000002',
  }).length).toBeGreaterThan(0);
  const identityRow=view.renderer.root.findByProps({
    testID:'draft-history-restore-change-0869000000003',
  });
  expect(identityRow.props.children).toContain('Stok kodu: S-3 → S-NEW');
  await act(async()=>{view.button('draft-history-preview-apply').props.onPress();});
  expect(getIdentityDraft).toHaveBeenCalledTimes(2);
  expect(onRestore).toHaveBeenCalledWith(restored);
  act(()=>view.renderer.unmount());
});

test('preview cancellation preserves basket and never performs second server read',async()=>{
  const getIdentityDraft=jest.fn().mockResolvedValue(snapshot);
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:jest.fn().mockResolvedValue({drafts:[summary]}),
    getIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onRestore=jest.fn();
  const view=render([line],onRestore);
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  act(()=>{view.button('draft-history-row-'+draftId).props.onPress();});
  await act(async()=>{view.button('draft-history-confirm').props.onPress();});
  act(()=>{view.button('draft-history-preview-cancel').props.onPress();});
  expect(view.renderer.root.findAllByProps({testID:'draft-history-preview-apply'}))
    .toHaveLength(0);
  expect(getIdentityDraft).toHaveBeenCalledTimes(1);
  expect(onRestore).not.toHaveBeenCalled();
  act(()=>view.renderer.unmount());
});

test('server changed draft after preview: reject final apply without overwriting',async()=>{
  const getIdentityDraft=jest.fn()
    .mockResolvedValueOnce(snapshot)
    .mockResolvedValueOnce({...snapshot,version:4});
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:jest.fn().mockResolvedValue({drafts:[summary]}),
    getIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onRestore=jest.fn();
  const view=render([line],onRestore);
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  act(()=>{view.button('draft-history-row-'+draftId).props.onPress();});
  await act(async()=>{view.button('draft-history-confirm').props.onPress();});
  await act(async()=>{view.button('draft-history-preview-apply').props.onPress();});
  expect(getIdentityDraft).toHaveBeenCalledTimes(2);
  expect(onRestore).not.toHaveBeenCalled();
  expect(view.renderer.root.findAllByProps({testID:'draft-history-restore-preview'}))
    .toHaveLength(0);
  expect(view.renderer.root.findByProps({testID:'draft-history-notice'}).props.children)
    .toContain('değişti');
  act(()=>view.renderer.unmount());
});

test('changing basket after preview invalidates apply and prevents remote overwrite',async()=>{
  const getIdentityDraft=jest.fn().mockResolvedValue(snapshot);
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:jest.fn().mockResolvedValue({drafts:[summary]}),
    getIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onRestore=jest.fn();
  const view=render([line],onRestore);
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  act(()=>{view.button('draft-history-row-'+draftId).props.onPress();});
  await act(async()=>{view.button('draft-history-confirm').props.onPress();});
  view.update([{...line,quantity:9}]);
  expect(view.renderer.root.findAllByProps({testID:'draft-history-preview-apply'}))
    .toHaveLength(0);
  expect(getIdentityDraft).toHaveBeenCalledTimes(1);
  expect(onRestore).not.toHaveBeenCalled();
  act(()=>view.renderer.unmount());
});

test('ambiguous revalidation after preview never applies or automatically retries',async()=>{
  const getIdentityDraft=jest.fn().mockResolvedValueOnce(snapshot)
    .mockRejectedValueOnce(new PosApiFailure('TIMEOUT'));
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:jest.fn().mockResolvedValue({drafts:[summary]}),
    getIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onRestore=jest.fn();
  const view=render([line],onRestore);
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  act(()=>{view.button('draft-history-row-'+draftId).props.onPress();});
  await act(async()=>{view.button('draft-history-confirm').props.onPress();});
  await act(async()=>{view.button('draft-history-preview-apply').props.onPress();});
  expect(getIdentityDraft).toHaveBeenCalledTimes(2);
  expect(onRestore).not.toHaveBeenCalled();
  expect(view.renderer.root.findAllByProps({testID:'draft-history-preview-apply'}))
    .toHaveLength(0);
  act(()=>view.renderer.unmount());
});

test('even a same-version server identity change invalidates the approved preview',async()=>{
  const changed={...snapshot,items:[{...line,stockCode:'SILENT-REPLACEMENT'}]};
  const getIdentityDraft=jest.fn()
    .mockResolvedValueOnce(snapshot)
    .mockResolvedValueOnce(changed);
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:jest.fn().mockResolvedValue({drafts:[summary]}),
    getIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onRestore=jest.fn();
  const view=render([line],onRestore);
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  act(()=>{view.button('draft-history-row-'+draftId).props.onPress();});
  await act(async()=>{view.button('draft-history-confirm').props.onPress();});
  await act(async()=>{view.button('draft-history-preview-apply').props.onPress();});
  expect(getIdentityDraft).toHaveBeenCalledTimes(2);
  expect(onRestore).not.toHaveBeenCalled();
  expect(view.renderer.root.findByProps({testID:'draft-history-notice'}).props.children)
    .toContain('değişti');
  act(()=>view.renderer.unmount());
});

test('two immediate final-confirmation taps cannot fetch or restore twice',async()=>{
  const getIdentityDraft=jest.fn().mockResolvedValue(snapshot);
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:jest.fn().mockResolvedValue({drafts:[summary]}),
    getIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onRestore=jest.fn();
  const view=render([line],onRestore);
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  act(()=>{view.button('draft-history-row-'+draftId).props.onPress();});
  await act(async()=>{view.button('draft-history-confirm').props.onPress();});
  await act(async()=>{
    const confirmation=view.button('draft-history-preview-apply');
    confirmation.props.onPress();
    confirmation.props.onPress();
  });
  expect(getIdentityDraft).toHaveBeenCalledTimes(2);
  expect(onRestore).toHaveBeenCalledTimes(1);
  act(()=>view.renderer.unmount());
});

test('older page replaces metadata only, clears previous confirmation and never edits basket',async()=>{
  const first = Array.from({length:10},(_,i)=>({
    ...summary,
    draftId:'7824fb0d-f924-491d-9c75-92c546fbb9'+String(99-i).padStart(2,'0'),
  }));
  const older={...summary,draftId:'00000000-0000-0000-0000-000000000001'};
  const ownIdentityDraftHistory=jest.fn()
    .mockResolvedValueOnce({drafts:first})
    .mockResolvedValueOnce({drafts:[older]})
    .mockResolvedValueOnce({drafts:first});
  const onRestore=jest.fn();
  const getIdentityDraft=jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory,getIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render([line],onRestore);
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  act(()=>{view.button('draft-history-row-'+first[0].draftId).props.onPress();});
  await act(async()=>{
    const olderButton=view.button('draft-history-older');
    olderButton.props.onPress();
    olderButton.props.onPress();
  });
  expect(ownIdentityDraftHistory).toHaveBeenCalledTimes(2);
  expect(ownIdentityDraftHistory).toHaveBeenLastCalledWith({
    accessToken:session.accessToken,merchantId,storeId,terminalId,limit:10,
    beforeUpdatedAt:first[9].updatedAt,beforeDraftId:first[9].draftId,
  });
  expect(view.renderer.root.findAllByProps({testID:'draft-history-confirm'})).toHaveLength(0);
  expect(view.renderer.root.findAllByProps({testID:'draft-history-row-'+first[0].draftId})).toHaveLength(0);
  expect(view.button('draft-history-row-'+older.draftId)).toBeDefined();
  expect(view.renderer.root.findAllByProps({testID:'draft-history-older'})).toHaveLength(0);
  expect(getIdentityDraft).not.toHaveBeenCalled();
  expect(onRestore).not.toHaveBeenCalled();
  await act(async()=>{view.button('draft-history-load').props.onPress();});
  expect(ownIdentityDraftHistory).toHaveBeenLastCalledWith({
    accessToken:session.accessToken,merchantId,storeId,terminalId,limit:10,
  });
  expect(view.button('draft-history-row-'+first[0].draftId)).toBeDefined();
  act(()=>view.renderer.unmount());
});


test.each(['light', 'dark'] as const)(
  '%s: old history/delete handlers cannot request with stale bearer after scope change',
  async scheme => {
    const ownIdentityDraftHistory = jest.fn().mockResolvedValue({drafts: [summary]});
    const deleteIdentityDraft = jest.fn().mockResolvedValue(undefined);
    const getIdentityDraft = jest.fn().mockResolvedValue(snapshot);
    jest.mocked(createPosApiClient).mockReturnValue({
      ownIdentityDraftHistory, deleteIdentityDraft, getIdentityDraft,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onDeleted = jest.fn();
    const currentProps = {
      palette: getPosPalette(scheme), store, terminalId,
      lines: [line], onRestore: jest.fn(), onDeleted,
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <OwnDraftHistoryPanel {...currentProps}
        session={session} baseUrl="https://previous.example.test"/>,
    );});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      const staleLoad = button('draft-history-load').props.onPress;
      await act(async () => {staleLoad();});
      act(() => {button('draft-history-delete-' + draftId).props.onPress();});
      const staleDelete = button('draft-history-delete-confirm').props.onPress;
      const staleRow = button('draft-history-row-' + draftId).props.onPress;
      ownIdentityDraftHistory.mockClear();
      act(() => {renderer.update(<OwnDraftHistoryPanel {...currentProps}
        session={{...session, accessToken: 'REPLACEMENT_JWT'}}
        baseUrl="https://next.example.test"/>);});
      await act(async () => {staleLoad(); staleDelete(); staleRow();});
      expect(ownIdentityDraftHistory).not.toHaveBeenCalled();
      expect(deleteIdentityDraft).not.toHaveBeenCalled();
      expect(getIdentityDraft).not.toHaveBeenCalled();
      expect(onDeleted).not.toHaveBeenCalled();
      await act(async () => {button('draft-history-load').props.onPress();});
      expect(ownIdentityDraftHistory).toHaveBeenCalledWith({
        accessToken: 'REPLACEMENT_JWT', merchantId, storeId, terminalId, limit: 10,
      });
      expect(deleteIdentityDraft).not.toHaveBeenCalled();
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: previous history failure and preview cancel cannot alter replacement session',
  async scheme => {
    let rejectOld!: (error: Error) => void;
    const firstRequest = new Promise<never>((_resolve, reject) => {
      rejectOld = reject;
    });
    const ownIdentityDraftHistory = jest.fn()
      .mockImplementationOnce(() => firstRequest)
      .mockResolvedValue({drafts: [summary]});
    const getIdentityDraft = jest.fn().mockResolvedValue(snapshot);
    jest.mocked(createPosApiClient).mockReturnValue({
      ownIdentityDraftHistory, getIdentityDraft,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const shared = {
      palette: getPosPalette(scheme), store, terminalId,
      lines: [line], onRestore: jest.fn(), onDeleted: jest.fn(),
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <OwnDraftHistoryPanel {...shared}
        session={session} baseUrl="https://before.example.test"/>,
    );});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      act(() => {button('draft-history-load').props.onPress();});
      act(() => {renderer.update(<OwnDraftHistoryPanel {...shared}
        session={{...session, accessToken: 'NEXT_HISTORY_JWT'}}
        baseUrl="https://after.example.test"/>);});
      await act(async () => {button('draft-history-load').props.onPress();});
      expect(ownIdentityDraftHistory).toHaveBeenLastCalledWith({
        accessToken: 'NEXT_HISTORY_JWT', merchantId, storeId, terminalId, limit: 10,
      });
      expect(button('draft-history-row-' + draftId)).toBeDefined();
      await act(async () => {rejectOld(new Error('old lookup failed'));});
      expect(renderer.root.findAllByProps({testID: 'draft-history-notice'}))
        .toHaveLength(0);
      expect(button('draft-history-row-' + draftId)).toBeDefined();
      act(() => {button('draft-history-row-' + draftId).props.onPress();});
      await act(async () => {button('draft-history-confirm').props.onPress();});
      const oldCancel = button('draft-history-preview-cancel').props.onPress;
      act(() => {renderer.update(<OwnDraftHistoryPanel {...shared}
        session={{...session, accessToken: 'FINAL_HISTORY_JWT'}}
        baseUrl="https://final.example.test"/>);});
      await act(async () => {button('draft-history-load').props.onPress();});
      act(() => {button('draft-history-row-' + draftId).props.onPress();});
      await act(async () => {button('draft-history-confirm').props.onPress();});
      act(() => {oldCancel();});
      expect(renderer.root.findAllByProps({testID: 'draft-history-restore-preview'}).length)
        .toBeGreaterThan(0);
      act(() => {button('draft-history-preview-cancel').props.onPress();});
      expect(renderer.root.findAllByProps({testID: 'draft-history-restore-preview'}))
        .toHaveLength(0);
      expect(shared.onRestore).not.toHaveBeenCalled();
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: old same-session history delete and restore confirmations cannot consume replacement intents',
  async scheme => {
    const ownIdentityDraftHistory = jest.fn().mockResolvedValue({drafts: [summary]});
    const deleteIdentityDraft = jest.fn().mockResolvedValue(undefined);
    const getIdentityDraft = jest.fn().mockResolvedValue(snapshot);
    jest.mocked(createPosApiClient).mockReturnValue({
      ownIdentityDraftHistory, deleteIdentityDraft, getIdentityDraft,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onRestore = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <OwnDraftHistoryPanel palette={getPosPalette(scheme)}
        baseUrl="https://pos.example.test" session={session} store={store}
        terminalId={terminalId} lines={[line]} onRestore={onRestore}/>,
    );});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      await act(async () => {button('draft-history-load').props.onPress();});
      const oldRow = button('draft-history-row-' + draftId).props.onPress;
      act(() => {button('draft-history-delete-' + draftId).props.onPress();});
      const oldDelete = button('draft-history-delete-confirm').props.onPress;
      // Same row, same version, but new confirmation intent.
      act(() => {button('draft-history-delete-' + draftId).props.onPress();});
      await act(async () => {oldDelete();});
      expect(deleteIdentityDraft).not.toHaveBeenCalled();
      await act(async () => {button('draft-history-delete-confirm').props.onPress();});
      expect(deleteIdentityDraft).toHaveBeenCalledTimes(1);
      // A refreshed history invalidates even an old row's callback with equal ID/version.
      await act(async () => {button('draft-history-load').props.onPress();});
      act(() => {oldRow();});
      expect(renderer.root.findAllByProps({testID: 'draft-history-confirm'})).toHaveLength(0);
      act(() => {button('draft-history-row-' + draftId).props.onPress();});
      const oldRestore = button('draft-history-confirm').props.onPress;
      act(() => {button('draft-history-row-' + draftId).props.onPress();});
      await act(async () => {oldRestore();});
      expect(getIdentityDraft).not.toHaveBeenCalled();
      await act(async () => {button('draft-history-confirm').props.onPress();});
      expect(getIdentityDraft).toHaveBeenCalledTimes(1);
      expect(renderer.root.findAllByProps({testID: 'draft-history-restore-preview'}).length)
        .toBeGreaterThan(0);
      expect(onRestore).not.toHaveBeenCalled();
    } finally {act(() => renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: old preview apply callback cannot restore a later preview in the same session',
  async scheme => {
    const ownIdentityDraftHistory = jest.fn().mockResolvedValue({drafts: [summary]});
    const getIdentityDraft = jest.fn().mockResolvedValue(snapshot);
    jest.mocked(createPosApiClient).mockReturnValue({
      ownIdentityDraftHistory, getIdentityDraft,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onRestore = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <OwnDraftHistoryPanel palette={getPosPalette(scheme)}
        baseUrl="https://pos.example.test" session={session} store={store}
        terminalId={terminalId} lines={[line]} onRestore={onRestore}/>,
    );});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      await act(async () => {button('draft-history-load').props.onPress();});
      act(() => {button('draft-history-row-' + draftId).props.onPress();});
      await act(async () => {button('draft-history-confirm').props.onPress();});
      const oldApply = button('draft-history-preview-apply').props.onPress;
      act(() => {button('draft-history-preview-cancel').props.onPress();});
      act(() => {button('draft-history-row-' + draftId).props.onPress();});
      await act(async () => {button('draft-history-confirm').props.onPress();});
      expect(getIdentityDraft).toHaveBeenCalledTimes(2);
      await act(async () => {oldApply();});
      expect(getIdentityDraft).toHaveBeenCalledTimes(2);
      expect(onRestore).not.toHaveBeenCalled();
      expect(renderer.root.findAllByProps({testID: 'draft-history-restore-preview'}).length)
        .toBeGreaterThan(0);
      await act(async () => {button('draft-history-preview-apply').props.onPress();});
      expect(getIdentityDraft).toHaveBeenCalledTimes(3);
      expect(onRestore).toHaveBeenCalledTimes(1);
      expect(onRestore).toHaveBeenCalledWith(snapshot);
    } finally {act(() => renderer.unmount());}
  },
);

const historyPage = (first: number) => Array.from({length:10}, (_,i) => ({
  ...summary, draftId:'7824fb0d-f924-491d-9c75-92c546fbb9' + String(first-i).padStart(2,'0'),
  updatedAt:'2026-11-21T12:00:00.123456Z',
}));
const historyScope = {accessToken:session.accessToken, merchantId, storeId, terminalId, limit:10};

test('3 → 2 → 1 uses fresh scoped cursors and cannot replay a delete or a previous back action', async () => {
  const first = historyPage(99), second = historyPage(89);
  const refreshed = historyPage(88);
  const third = historyPage(79)[0];
  const list = jest.fn()
    .mockResolvedValueOnce({drafts:first})
    .mockResolvedValueOnce({drafts:second})
    .mockResolvedValueOnce({drafts:[third]})
    .mockResolvedValueOnce({drafts:refreshed})
    .mockResolvedValueOnce({drafts:[summary]});
  const remove = jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:list, deleteIdentityDraft:remove,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render();
  const press = (id:string) => view.button('draft-history-' + id).props.onPress();
  const visible = (id:string) => view.renderer.root.findAllByProps({testID:'draft-history-' + id});
  try {
    await act(async () => {press('load');});
    expect(visible('newer')).toHaveLength(0);
    await act(async () => {press('older');});
    await act(async () => {press('older');});
    expect(list).toHaveBeenLastCalledWith({...historyScope,
      beforeUpdatedAt:second[9].updatedAt,beforeDraftId:second[9].draftId});
    act(() => {press('delete-' + third.draftId);});
    const staleDelete = view.button('draft-history-delete-confirm').props.onPress;
    const back = view.button('draft-history-newer').props.onPress;
    await act(async () => {back(); back();});
    expect(list).toHaveBeenCalledTimes(4);
    expect(list).toHaveBeenLastCalledWith({...historyScope,
      beforeUpdatedAt:first[9].updatedAt,beforeDraftId:first[9].draftId});
    expect(visible('delete-confirm')).toHaveLength(0);
    expect(visible('row-' + second[0].draftId)).toHaveLength(0);
    expect(visible('row-' + refreshed[0].draftId).length).toBeGreaterThan(0);
    expect(JSON.stringify(view.renderer.toJSON())).toContain('Sayfa 2');
    await act(async () => {back(); staleDelete();});
    expect(list).toHaveBeenCalledTimes(4);
    expect(remove).not.toHaveBeenCalled();
    act(() => {press('row-' + refreshed[0].draftId);});
    await act(async () => {press('newer');});
    expect(list).toHaveBeenLastCalledWith(historyScope);
    expect(visible('newer')).toHaveLength(0);
    expect(visible('confirm')).toHaveLength(0);
    expect(visible('row-' + draftId).length).toBeGreaterThan(0);
    expect(view.onRestore).not.toHaveBeenCalled();
  } finally {act(() => view.renderer.unmount());}
});

test('empty last page allows return, access revocation hides all rows and drops cursor history', async () => {
  const first = historyPage(99);
  const list = jest.fn()
    .mockResolvedValueOnce({drafts:first})
    .mockResolvedValueOnce({drafts:[]})
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN',403))
    .mockResolvedValueOnce({drafts:first});
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:list,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render();
  const press = (id:string) => view.button('draft-history-' + id).props.onPress();
  try {
    await act(async () => {press('load');});
    await act(async () => {press('older');});
    expect(JSON.stringify(view.renderer.toJSON())).toContain('Sayfa 2 · 0 kayıt');
    const back = view.button('draft-history-newer').props.onPress;
    await act(async () => {back();});
    expect(JSON.stringify(view.renderer.toJSON())).toContain('yetkisi kaldırıldı');
    expect(JSON.stringify(view.renderer.toJSON())).not.toContain(first[0].draftId);
    await act(async () => {back();});
    expect(list).toHaveBeenCalledTimes(3);
    await act(async () => {press('load');});
    expect(list).toHaveBeenLastCalledWith(historyScope);
    expect(view.renderer.root.findAllByProps({testID:'draft-history-newer'})).toHaveLength(0);
    expect(view.onRestore).not.toHaveBeenCalled();
    expect(view.onDeleted).not.toHaveBeenCalled();
  } finally {act(() => view.renderer.unmount());}
});


test.each(['light','dark'] as const)(
  '%s exact delete target and local cancellation retire same-tick and replaced confirmations',
  async scheme => {
    const other = {...summary,draftId:'7824fb0d-f924-491d-9c75-92c546fbb937',
      version:4,itemCount:2,updatedAt:'2026-11-21T13:00:00Z'};
    const ownIdentityDraftHistory=jest.fn().mockResolvedValue({drafts:[summary,other]});
    const deleteIdentityDraft=jest.fn().mockResolvedValue(undefined);
    const onRestore=jest.fn(),onDeleted=jest.fn();
    jest.mocked(createPosApiClient).mockReturnValue({
      ownIdentityDraftHistory,deleteIdentityDraft,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const view=render([line],onRestore,onDeleted,scheme);
    const nodes=(testID:string)=>view.renderer.root.findAllByProps({testID});
    const target=()=>view.renderer.root.findByProps({testID:'draft-history-delete-target'}).props.children;
    const press=(id:string)=>view.button(id).props.onPress;
    try {
      await act(async()=>{press('draft-history-load')();});
      act(()=>press('draft-history-delete-'+draftId)());
      expect(target()).toContain(draftId);
      expect(target()).toContain('1 ürün · Sürüm 3');
      const staleConfirm=press('draft-history-delete-confirm');
      const staleCancel=press('draft-history-delete-cancel');
      await act(async()=>{staleCancel();staleConfirm();});
      expect(nodes('draft-history-delete-prompt')).toHaveLength(0);
      expect(deleteIdentityDraft).not.toHaveBeenCalled();
      expect(onDeleted).not.toHaveBeenCalled();
      expect(ownIdentityDraftHistory).toHaveBeenCalledTimes(1);
      act(()=>press('draft-history-delete-'+other.draftId)());
      expect(target()).toContain(other.draftId);
      expect(target()).toContain('2 ürün · Sürüm 4');
      await act(async()=>{staleCancel();staleConfirm();});
      expect(target()).toContain(other.draftId);
      expect(deleteIdentityDraft).not.toHaveBeenCalled();
      await act(async()=>{press('draft-history-delete-confirm')();});
      expect(deleteIdentityDraft).toHaveBeenCalledTimes(1);
      expect(deleteIdentityDraft).toHaveBeenCalledWith({
        accessToken:session.accessToken,merchantId,storeId,terminalId,
        draftId:other.draftId,expectedVersion:4,
      });
      expect(onDeleted).toHaveBeenCalledWith(other.draftId);
      expect(onRestore).not.toHaveBeenCalled();
    } finally {act(()=>view.renderer.unmount());}
  },
);

test.each(['light','dark'] as const)(
  '%s cancel initial restore and final preview without a late GET or local overwrite',
  async scheme => {
    const ownIdentityDraftHistory=jest.fn().mockResolvedValue({drafts:[summary]});
    const getIdentityDraft=jest.fn().mockResolvedValue(snapshot);
    const deleteIdentityDraft=jest.fn();
    const onRestore=jest.fn(),onDeleted=jest.fn();
    jest.mocked(createPosApiClient).mockReturnValue({
      ownIdentityDraftHistory,getIdentityDraft,deleteIdentityDraft,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const view=render([line],onRestore,onDeleted,scheme);
    const nodes=(testID:string)=>view.renderer.root.findAllByProps({testID});
    const press=(id:string)=>view.button(id).props.onPress;
    try {
      await act(async()=>{press('draft-history-load')();});
      act(()=>press('draft-history-row-'+draftId)());
      const target=view.renderer.root.findByProps({testID:'draft-history-restore-target'}).props.children;
      expect(target).toContain(draftId);
      expect(target).toContain('1 ürün · Sürüm 3');
      const staleConfirm=press('draft-history-confirm');
      const staleCancel=press('draft-history-confirm-cancel');
      await act(async()=>{staleCancel();staleConfirm();});
      expect(nodes('draft-history-restore-prompt')).toHaveLength(0);
      expect(getIdentityDraft).not.toHaveBeenCalled();
      act(()=>press('draft-history-row-'+draftId)());
      await act(async()=>{staleCancel();staleConfirm();});
      expect(nodes('draft-history-restore-prompt').length).toBeGreaterThan(0);
      expect(getIdentityDraft).not.toHaveBeenCalled();
      await act(async()=>{press('draft-history-confirm')();});
      expect(getIdentityDraft).toHaveBeenCalledTimes(1);
      expect(view.renderer.root.findByProps({testID:'draft-history-preview-target'}).props.children)
        .toContain(draftId);
      const apply=press('draft-history-preview-apply');
      const cancel=press('draft-history-preview-cancel');
      await act(async()=>{cancel();apply();});
      expect(nodes('draft-history-restore-preview')).toHaveLength(0);
      expect(getIdentityDraft).toHaveBeenCalledTimes(1);
      expect(onRestore).not.toHaveBeenCalled();
      expect(deleteIdentityDraft).not.toHaveBeenCalled();
      expect(onDeleted).not.toHaveBeenCalled();
      expect(ownIdentityDraftHistory).toHaveBeenCalledTimes(1);
      act(()=>press('draft-history-row-'+draftId)());
      await act(async()=>{press('draft-history-confirm')();});
      await act(async()=>{cancel();apply();});
      expect(nodes('draft-history-restore-preview').length).toBeGreaterThan(0);
      await act(async()=>{press('draft-history-preview-apply')();});
      expect(getIdentityDraft).toHaveBeenCalledTimes(3);
      expect(onRestore).toHaveBeenCalledTimes(1);
      expect(onRestore).toHaveBeenCalledWith(snapshot);
    } finally {act(()=>view.renderer.unmount());}
  },
);

test('retired delete confirmation cannot dispatch after same-tick replacement by restore', async()=>{
  const ownIdentityDraftHistory=jest.fn().mockResolvedValue({drafts:[summary]});
  const getIdentityDraft=jest.fn().mockResolvedValue(snapshot);
  const deleteIdentityDraft=jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory,getIdentityDraft,deleteIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render();
  try {
    await act(async()=>{view.button('draft-history-load').props.onPress();});
    act(()=>view.button('draft-history-delete-'+draftId).props.onPress());
    const oldDelete=view.button('draft-history-delete-confirm').props.onPress;
    const chooseRestore=view.button('draft-history-row-'+draftId).props.onPress;
    await act(async()=>{chooseRestore();oldDelete();});
    expect(deleteIdentityDraft).not.toHaveBeenCalled();
    expect(view.button('draft-history-confirm')).toBeDefined();
    const oldRestore=view.button('draft-history-confirm').props.onPress;
    act(()=>view.renderer.unmount());
    await act(async()=>{oldRestore();oldDelete();});
    expect(getIdentityDraft).not.toHaveBeenCalled();
    expect(deleteIdentityDraft).not.toHaveBeenCalled();
  } finally {
    // The mounted view is always retired above; no retained action may dispatch.
  }
});


test.each(['light','dark'] as const)(
  '%s: draft reference filter searches only the loaded page and retires hidden actions',
  async scheme => {
    const other = {...summary,draftId:'7824fb0d-f924-491d-9c75-92c546fbb937'};
    const list=jest.fn().mockResolvedValue({drafts:[summary,other]});
    const getIdentityDraft=jest.fn();
    const deleteIdentityDraft=jest.fn();
    jest.mocked(createPosApiClient).mockReturnValue({
      ownIdentityDraftHistory:list,getIdentityDraft,deleteIdentityDraft,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const view=render([line],jest.fn(),jest.fn(),scheme);
    const nodes=(testID:string)=>view.renderer.root.findAllByProps({testID});
    const press=(id:string)=>view.button(id).props.onPress;
    const input=()=>nodes('draft-history-reference-input')
      .find(node=>typeof node.props.onChangeText==='function')!;
    const count=()=>view.renderer.root.findByProps({testID:'draft-history-reference-count'}).props.children;
    try {
      await act(async()=>{press('draft-history-load')();});
      act(()=>press('draft-history-delete-'+draftId)());
      const oldDelete=press('draft-history-delete-confirm');
      const oldChoose=press('draft-history-row-'+draftId);
      const oldAskDelete=press('draft-history-delete-'+draftId);
      await act(async()=>{
        input().props.onChangeText('FBB937');
        oldDelete();oldChoose();oldAskDelete();
      });
      expect(nodes('draft-history-row-'+draftId)).toHaveLength(0);
      expect(nodes('draft-history-row-'+other.draftId).length).toBeGreaterThan(0);
      expect(nodes('draft-history-delete-prompt')).toHaveLength(0);
      expect(nodes('draft-history-restore-prompt')).toHaveLength(0);
      expect(count()).toContain('1 / 2 kayıt eşleşiyor');
      act(()=>input().props.onChangeText('G'));
      expect(count()).toContain('Geçersiz referans');
      expect(nodes('draft-history-row-'+other.draftId)).toHaveLength(0);
      act(()=>input().props.onChangeText('ABCD'));
      expect(count()).toContain('Bu sayfada eşleşme yok');
      act(()=>press('draft-history-reference-clear')());
      expect(input().props.value).toBe('');
      expect(nodes('draft-history-row-'+draftId).length).toBeGreaterThan(0);
      await act(async()=>{oldChoose();oldAskDelete();oldDelete();});
      expect(nodes('draft-history-delete-prompt')).toHaveLength(0);
      expect(nodes('draft-history-restore-prompt')).toHaveLength(0);
      // Repeated same-render edits ending at the same value must still leave
      // newly rendered row actions usable.
      act(()=>{
        const edit=input().props.onChangeText;
        edit('FBB937');edit('');
      });
      act(()=>press('draft-history-row-'+other.draftId)());
      expect(view.renderer.root.findByProps({testID:'draft-history-restore-target'}).props.children)
        .toContain(other.draftId);
      expect(list).toHaveBeenCalledTimes(1);
      expect(getIdentityDraft).not.toHaveBeenCalled();
      expect(deleteIdentityDraft).not.toHaveBeenCalled();
      expect(view.onRestore).not.toHaveBeenCalled();
      expect(view.onDeleted).not.toHaveBeenCalled();
    } finally {act(()=>view.renderer.unmount());}
  },
);

test('draft reference no-match keeps server pagination available and resets on page change',async()=>{
  const first=historyPage(99),second=historyPage(89);
  const list=jest.fn().mockResolvedValueOnce({drafts:first})
    .mockResolvedValueOnce({drafts:second}).mockResolvedValueOnce({drafts:first});
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory:list,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view=render();
  const press=(id:string)=>view.button('draft-history-'+id).props.onPress;
  const input=()=>view.renderer.root.findAllByProps({testID:'draft-history-reference-input'})
    .find(node=>typeof node.props.onChangeText==='function')!;
  try {
    await act(async()=>{press('load')();});
    act(()=>input().props.onChangeText('ABCD'));
    const staleEdit=input().props.onChangeText;
    const staleClear=press('reference-clear');
    expect(list).toHaveBeenCalledTimes(1);
    await act(async()=>{press('older')();});
    expect(list).toHaveBeenLastCalledWith({...historyScope,
      beforeUpdatedAt:first[9].updatedAt,beforeDraftId:first[9].draftId});
    expect(input().props.value).toBe('');
    act(()=>input().props.onChangeText('FBB989'));
    act(()=>{staleEdit('ABCD');staleClear();});
    expect(input().props.value).toBe('FBB989');
    await act(async()=>{press('newer')();});
    expect(list).toHaveBeenLastCalledWith(historyScope);
    expect(input().props.value).toBe('');
    expect(list).toHaveBeenCalledTimes(3);
    expect(view.onRestore).not.toHaveBeenCalled();
    expect(view.onDeleted).not.toHaveBeenCalled();
  } finally {act(()=>view.renderer.unmount());}
});


test.each(['background','inactive','unknown'] as const)(
  'confirmed draft deletion cannot dispatch while %s before lifecycle callback', async state => {
    const remove = jest.fn().mockResolvedValue(undefined);
    jest.mocked(createPosApiClient).mockReturnValue({
      ownIdentityDraftHistory: jest.fn().mockResolvedValue({drafts:[summary]}),
      deleteIdentityDraft: remove,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const view = render();
    try {
      await act(async () => {view.button('draft-history-load').props.onPress();});
      act(() => {view.button('draft-history-delete-' + draftId).props.onPress();});
      const confirm = view.button('draft-history-delete-confirm').props.onPress;
      AppState.currentState = state;
      await act(async () => {confirm();});
      expect(remove).not.toHaveBeenCalled();
      expect(view.onDeleted).not.toHaveBeenCalled();
    } finally {act(() => view.renderer.unmount());}
  },
);

test('a mutated bearer cannot replace the authorized draft-confirmation actor before rerender', async () => {
  const remove = jest.fn();
  const read = jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory: jest.fn().mockResolvedValue({drafts:[summary]}),
    deleteIdentityDraft: remove, getIdentityDraft: read,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render();
  const mutable = session as PosSessionSnapshot & {accessToken: string};
  const original = mutable.accessToken;
  try {
    await act(async () => {view.button('draft-history-load').props.onPress();});
    act(() => {view.button('draft-history-delete-' + draftId).props.onPress();});
    const confirm = view.button('draft-history-delete-confirm').props.onPress;
    mutable.accessToken = 'changed-before-render';
    await act(async () => {confirm();});
    expect(remove).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
    expect(view.onDeleted).not.toHaveBeenCalled();
  } finally {mutable.accessToken = original; act(() => view.renderer.unmount());}
});


test('late restore response before background lifecycle event cannot create a preview', async () => {
  let finish!: (value: IdentityDraftSnapshot) => void;
  const pending = new Promise<IdentityDraftSnapshot>(resolve => {finish = resolve;});
  const read = jest.fn().mockReturnValue(pending);
  jest.mocked(createPosApiClient).mockReturnValue({
    ownIdentityDraftHistory: jest.fn().mockResolvedValue({drafts:[summary]}),
    getIdentityDraft: read,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render();
  try {
    await act(async () => {view.button('draft-history-load').props.onPress();});
    act(() => {view.button('draft-history-row-' + draftId).props.onPress();});
    act(() => {view.button('draft-history-confirm').props.onPress();});
    expect(read).toHaveBeenCalledTimes(1);
    AppState.currentState = 'background';
    await act(async () => {finish(snapshot); await pending;});
    expect(view.renderer.root.findAllByProps({testID:'draft-history-restore-preview'})).toHaveLength(0);
    expect(view.onRestore).not.toHaveBeenCalled();
  } finally {act(() => view.renderer.unmount());}
});
