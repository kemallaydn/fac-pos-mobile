import React from 'react';
import {AppState} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import InternalTerminalSearchPanel from '../src/features/catalog/InternalTerminalSearchPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient, PosApiFailure, type InternalProductListItem} from
  '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot, PosStoreSelection} from
  '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const originalAppState=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{jest.restoreAllMocks();AppState.currentState=originalAppState;});

const merchantId = 'e3064b99-cc11-480d-81fa-d624a496510a';
const storeId = '7b53ef57-8ab1-4bea-bde4-94e5bddbaafd';
const terminalId = '1ea22692-5965-42db-a6a1-b4e2b1e40a72';
const userId = 'abecc344-226c-4a75-abf7-8f69e45686af';
const productId = 'f99f1ed9-a3ab-4fb2-8f5d-6effc79c660d';
const product: InternalProductListItem = {
  id: productId, sku: 'SKU-APPLE', description: 'Elma', barcodes: ['0000123'],
};
const store: PosStoreSelection = {merchantId, storeId, merchantName: 'Market', storeName: 'Merkez'};
const page = (products: readonly InternalProductListItem[], pageNo=0, hasNext=false) => ({
  merchantId, storeId, page: pageNo, limit: 20, hasNext, products,
});
function session(role: 'OWNER'|'MANAGER'|'CASHIER'|'AUDITOR' = 'CASHIER'): PosSessionSnapshot {
  return {
    accessToken: 'MEMORY_A', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    user: {id: userId, displayName: 'Kasiyer'},
    context: {userId, merchants: [
      {id: merchantId, name: 'Market', role, stores: [{id: storeId, name: 'Merkez', code: '01'}]},
    ]},
  };
}
const setClient = (searchInternalCatalog: jest.Mock) =>
  jest.mocked(createPosApiClient).mockReturnValue({
    searchInternalCatalog,
  } as unknown as ReturnType<typeof createPosApiClient>);

function render(start: PosSessionSnapshot = session(), scheme: 'light'|'dark'='light') {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  const element = (
    s: PosSessionSnapshot, selected: PosStoreSelection=store, terminal=terminalId,
    baseUrl='https://pos.example.test',
  ) => <InternalTerminalSearchPanel
    palette={getPosPalette(scheme)} session={s} store={selected}
    terminalId={terminal} baseUrl={baseUrl}/>;
  act(() => {renderer = ReactTestRenderer.create(element(start));});
  const button = (id: string) => renderer.root.findAllByProps({testID: id})
    .find(x => typeof x.props.onPress === 'function')!;
  const rows = () => renderer.root.findAllByProps({
    testID: 'internal-terminal-search-item-' + productId,
  });
  const notice = () => renderer.root.findAllByProps({testID: 'internal-terminal-search-notice'});
  const type = (value: string) => act(() => {
    renderer.root.findByProps({testID:'internal-terminal-search-input'})
      .props.onChangeText(value);
  });
  return {renderer, button, rows, notice, type,
    update: (s: PosSessionSnapshot, selected=store, terminal=terminalId,
      baseUrl='https://pos.example.test') => act(() =>
      renderer.update(element(s, selected, terminal, baseUrl))),
    dispose: () => act(() => renderer.unmount()),
  };
}

test.each(['light','dark'] as const)(
  '%s cashier read-only search is voluntary, exact-scope and no finance UI', async scheme => {
    const fetch = jest.fn().mockResolvedValue(page([product]));
    setClient(fetch);
    const view = render(session(), scheme);
    try {
      expect(fetch).not.toHaveBeenCalled();
      view.type('Elma');
      expect(fetch).not.toHaveBeenCalled();
      await act(async () => {view.button('internal-terminal-search-submit').props.onPress();});
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(fetch).toHaveBeenCalledWith({
        accessToken: 'MEMORY_A', merchantId, storeId, terminalId,
        query: 'Elma', page: 0, limit: 20,
      });
      expect(view.rows().length).toBeGreaterThan(0);
      const ui = JSON.stringify(view.renderer.toJSON());
      expect(ui).toContain('0000123');
      expect(ui).toContain('Fiyat ve stok doğrulanmadı');
      expect(ui).not.toMatch(/Ödenecek: [0-9]|Satış tamamlandı|Ödeme onaylandı/);
      expect(view.renderer.root.findAllByProps({testID:'catalog-add-button'})).toHaveLength(0);
    } finally {view.dispose();}
  },
);

test('auditor, expired token and foreign store never show the panel or issue reads', () => {
  const fetch = jest.fn(); setClient(fetch);
  const view = render(session('CASHIER'));
  try {
    view.update(session('AUDITOR'));
    expect(view.renderer.root.findAllByProps({testID:'internal-terminal-search-panel'}))
      .toHaveLength(0);
    view.update({...session(), accessTokenExpiresAt:'2000-01-01T00:00:00Z'});
    expect(view.renderer.root.findAllByProps({testID:'internal-terminal-search-panel'}))
      .toHaveLength(0);
    view.update(session(), {...store, storeId:'bc74d143-c394-4d6e-a98b-8b4d48d99753'});
    expect(view.renderer.root.findAllByProps({testID:'internal-terminal-search-panel'}))
      .toHaveLength(0);
    expect(fetch).not.toHaveBeenCalled();
  } finally {view.dispose();}
});

test('untrusted short or blank query cannot issue request', () => {
  const fetch=jest.fn(); setClient(fetch);
  const view=render();
  try {
    for (const q of ['', 'a', ' Elma', 'Elma ', 'El\nma',
      'El\u0080ma', 'El\u009fma', 'El\ud800ma', 'El\udc00ma']) {
      view.type(q);
      expect(view.button('internal-terminal-search-submit').props.disabled).toBe(true);
    }
    expect(fetch).not.toHaveBeenCalled();
  } finally {view.dispose();}
});

test('editing query retires delayed result and old submit callback', async () => {
  let resolve!: (response: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(r => {resolve=r;});
  const fetch = jest.fn().mockReturnValueOnce(pending)
    .mockResolvedValueOnce(page([product]));
  setClient(fetch);
  const view=render();
  try {
    view.type('Elma');
    const oldSubmit=view.button('internal-terminal-search-submit').props.onPress as ()=>void;
    act(() => oldSubmit());
    expect(fetch).toHaveBeenCalledTimes(1);
    view.type('Armut');
    act(() => oldSubmit());
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(async () => {resolve(page([product])); await pending;});
    expect(view.rows()).toHaveLength(0);
    await act(async () => {view.button('internal-terminal-search-submit').props.onPress();});
    expect(fetch).toHaveBeenNthCalledWith(2, {
      accessToken:'MEMORY_A',merchantId,storeId,terminalId,
      query:'Armut',page:0,limit:20,
    });
    expect(view.rows().length).toBeGreaterThan(0);
  } finally {view.dispose();}
});

test('stale A to B to A session response cannot repopulate current search', async () => {
  let resolve!: (result: ReturnType<typeof page>) => void;
  const pending=new Promise<ReturnType<typeof page>>(r=>{resolve=r;});
  const fetch=jest.fn().mockReturnValue(pending); setClient(fetch);
  const original=session();
  const view=render(original);
  try {
    view.type('Elma');
    act(()=>view.button('internal-terminal-search-submit').props.onPress());
    view.update({...original, accessToken:'MEMORY_B'});
    view.update(original);
    await act(async()=>{resolve(page([product]));await pending;});
    expect(view.rows()).toHaveLength(0);
    expect(view.notice()).toHaveLength(0);
  } finally {view.dispose();}
});

test('foreign response/403/feature-off response cannot leave stale identity rows', async () => {
  const fetch=jest.fn()
    .mockResolvedValueOnce(page([product]))
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN',403))
    .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR',404));
  setClient(fetch);
  const view=render();
  try {
    view.type('Elma');
    await act(async()=>{view.button('internal-terminal-search-submit').props.onPress();});
    expect(view.rows().length).toBeGreaterThan(0);
    await act(async()=>{view.button('internal-terminal-search-submit').props.onPress();});
    expect(view.rows()).toHaveLength(0);
    expect(JSON.stringify(view.notice()[0].props.children)).toContain('yetkisi geçersiz');
    await act(async()=>{view.button('internal-terminal-search-submit').props.onPress();});
    expect(view.rows()).toHaveLength(0);
    expect(JSON.stringify(view.notice()[0].props.children)).toContain('kapalı');
  } finally {view.dispose();}
});

test('double press shares one in-flight request', async () => {
  let resolve!: (result: ReturnType<typeof page>) => void;
  const pending=new Promise<ReturnType<typeof page>>(r=>{resolve=r;});
  const fetch=jest.fn().mockReturnValue(pending);setClient(fetch);
  const view=render();
  try {
    view.type('Elma');
    const press=view.button('internal-terminal-search-submit').props.onPress as ()=>void;
    act(()=>{press();press();press();});
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(async()=>{resolve(page([product]));await pending;});
    expect(view.rows().length).toBeGreaterThan(0);
  } finally {view.dispose();}
});

test.each(['id', 'sku'])('page 1 duplicates invalidate prior read-only page: %s', async (kind) => {
  const first:InternalProductListItem[]=Array.from({length:20},(_,i)=>({
    id:String(i+1).padStart(8,'0')+'-0000-4000-8000-000000000001',
    sku:'S'+i,description:'Elma '+i,barcodes:['00'+i],
  }));
  const fetch=jest.fn().mockResolvedValueOnce(page(first,0,true))
    .mockResolvedValueOnce(page([kind === 'id' ? first[0] : {...first[0], id: '2005f337-2e39-4d03-813c-775b18af3608', barcodes: ['987']}],1,false));
  setClient(fetch);
  const view=render();
  try {
    view.type('Elma');
    await act(async()=>{view.button('internal-terminal-search-submit').props.onPress();});
    expect(view.button('internal-terminal-search-more')).toBeDefined();
    await act(async()=>{view.button('internal-terminal-search-more').props.onPress();});
    expect(fetch).toHaveBeenNthCalledWith(2,{
      accessToken:'MEMORY_A',merchantId,storeId,terminalId,
      query:'Elma',page:1,limit:20,
    });
    expect(view.renderer.root.findAllByProps({testID:'internal-terminal-search-item-'+first[0].id}))
      .toHaveLength(0);
    expect(JSON.stringify(view.notice()[0].props.children)).toContain('doğrulanamadı');
  } finally {view.dispose();}
});

test('terminal change invalidates retained callbacks and in-flight results', async () => {
  let resolve!: (result: ReturnType<typeof page>) => void;
  const pending=new Promise<ReturnType<typeof page>>(r=>{resolve=r;});
  const fetch=jest.fn().mockReturnValue(pending);setClient(fetch);
  const view=render();
  try {
    view.type('Elma');
    const stale=view.button('internal-terminal-search-submit').props.onPress as ()=>void;
    act(()=>stale());
    view.update(session(),store,'aaf57788-020e-47cb-81a3-5add05b50d1c');
    act(()=>stale());
    await act(async()=>{resolve(page([product]));await pending;});
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(view.rows()).toHaveLength(0);
  } finally {view.dispose();}
});


test.each(['light','dark'] as const)(
  '%s result picker filters cached identities only, no second network GET or basket write', async scheme => {
    const pear: InternalProductListItem = {
      id: '1d2a5b4d-85ea-4057-8ed2-d304bc7f5682',
      sku: 'SKU-PEAR', description: 'Armut', barcodes: ['003456'],
    };
    const fetch=jest.fn().mockResolvedValue(page([product,pear]));setClient(fetch);
    const v=render(session(),scheme);
    try {
      v.type('Elma');
      await act(async()=>{v.button('internal-terminal-search-submit').props.onPress();});
      const filter=v.renderer.root.findAllByProps({testID:'internal-terminal-local-filter'})
        .find(x=>typeof x.props.onChangeText==='function')!;
      act(()=>filter.props.onChangeText('sku-pear'));
      expect(v.rows()).toHaveLength(0);
      expect(v.renderer.root.findAllByProps({
        testID:'internal-terminal-search-item-'+pear.id,
      }).length).toBeGreaterThan(0);
      expect(fetch).toHaveBeenCalledTimes(1);
      act(()=>v.button('internal-terminal-local-select-'+pear.id).props.onPress());
      const preview=v.renderer.root.findAllByProps({
        testID:'internal-terminal-local-selection',
      });
      expect(preview.length).toBeGreaterThan(0);
      expect(JSON.stringify(v.renderer.toJSON())).toContain('Sepete eklenmedi.');
      expect(v.renderer.root.findAllByProps({testID:'catalog-add-button'}))
        .toHaveLength(0);
      expect(fetch).toHaveBeenCalledTimes(1);
    } finally {v.dispose();}
  },
);

test('changing backend search query clears local preview and stale picker handlers', async () => {
  const fetch=jest.fn().mockResolvedValueOnce(page([product]))
    .mockResolvedValueOnce(page([]));setClient(fetch);
  const v=render();
  try {
    v.type('Elma');
    await act(async()=>{v.button('internal-terminal-search-submit').props.onPress();});
    const oldTouch=v.button('internal-terminal-local-select-'+productId)
      .props.onPress as ()=>void;
    act(()=>oldTouch());
    expect(v.renderer.root.findAllByProps({testID:'internal-terminal-local-selection'})
      .length).toBeGreaterThan(0);
    v.type('Armut');
    act(()=>oldTouch());
    expect(v.renderer.root.findAllByProps({testID:'internal-terminal-local-selection'}))
      .toHaveLength(0);
    expect(v.rows()).toHaveLength(0);
    await act(async()=>{v.button('internal-terminal-search-submit').props.onPress();});
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(v.renderer.root.findAllByProps({testID:'internal-terminal-local-selection'}))
      .toHaveLength(0);
  } finally {v.dispose();}
});

test('role and terminal revocation remove previously selected local identity', async () => {
  const fetch=jest.fn().mockResolvedValue(page([product]));setClient(fetch);
  const v=render(session('CASHIER'));
  try {
    v.type('Elma');
    await act(async()=>{v.button('internal-terminal-search-submit').props.onPress();});
    act(()=>v.button('internal-terminal-local-select-'+productId).props.onPress());
    expect(v.renderer.root.findAllByProps({testID:'internal-terminal-local-selection'})
      .length).toBeGreaterThan(0);
    v.update(session('AUDITOR'));
    expect(v.renderer.root.findAllByProps({testID:'internal-terminal-local-selection'}))
      .toHaveLength(0);
    v.update(session('CASHIER'),store,'d907bd9f-8e0d-4ee2-9d68-bc242c8fbc48');
    expect(v.renderer.root.findAllByProps({testID:'internal-terminal-local-selection'}))
      .toHaveLength(0);
    expect(fetch).toHaveBeenCalledTimes(1);
  } finally {v.dispose();}
});

test.each(['light','dark'] as const)(
  '%s hardware keyboard Enter performs only one explicit identity-only lookup', async scheme => {
    const fetch = jest.fn().mockResolvedValue(page([product]));
    setClient(fetch);
    const view = render(session(), scheme);
    try {
      const input = () => view.renderer.root.findByProps({
        testID: 'internal-terminal-search-input',
      });
      expect(input().props.returnKeyType).toBe('search');
      expect(fetch).not.toHaveBeenCalled();
      view.type('Elma');
      await act(async () => {input().props.onSubmitEditing();});
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(fetch).toHaveBeenCalledWith({
        accessToken: 'MEMORY_A', merchantId, storeId, terminalId,
        query: 'Elma', page: 0, limit: 20,
      });
      expect(view.rows().length).toBeGreaterThan(0);
      expect(view.renderer.root.findAllByProps({testID:'catalog-add-button'}))
        .toHaveLength(0);
    } finally {view.dispose();}
  },
);

test('invalid, stale and repeated Enter cannot bypass query or pending-request fences', async () => {
  let resolve!: (response: ReturnType<typeof page>) => void;
  const pending = new Promise<ReturnType<typeof page>>(r => {resolve = r;});
  const fetch = jest.fn().mockReturnValueOnce(pending)
    .mockResolvedValueOnce(page([]));
  setClient(fetch);
  const view = render();
  try {
    const input = () => view.renderer.root.findByProps({
      testID: 'internal-terminal-search-input',
    });
    view.type('a');
    act(() => input().props.onSubmitEditing());
    expect(fetch).not.toHaveBeenCalled();
    view.type('Elma');
    const oldEnter = input().props.onSubmitEditing as () => void;
    act(() => {oldEnter(); oldEnter(); oldEnter();});
    expect(fetch).toHaveBeenCalledTimes(1);
    view.type('Armut');
    act(() => oldEnter());
    expect(fetch).toHaveBeenCalledTimes(1);
    await act(async () => {resolve(page([product])); await pending;});
    expect(view.rows()).toHaveLength(0);
    await act(async () => {input().props.onSubmitEditing();});
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenNthCalledWith(2, {
      accessToken:'MEMORY_A', merchantId, storeId, terminalId,
      query:'Armut', page:0, limit:20,
    });
  } finally {view.dispose();}
});

test('actual inactive state prevents manual and hardware Enter requests before dismissal',()=>{
  const fetch=jest.fn();setClient(fetch);
  const v=render();
  try{
    v.type('Elma');
    const enter=v.renderer.root.findByProps({testID:'internal-terminal-search-input'}).props.onSubmitEditing;
    const press=v.button('internal-terminal-search-submit').props.onPress;
    AppState.currentState='background';
    act(()=>{press();enter();});
    expect(fetch).not.toHaveBeenCalled();
  }finally{v.dispose();}
});

test.each(['light','dark'] as const)(
  '%s exact server barcode is represented without another filter or network call', async scheme => {
    // Case-distinct aliases remain separate exact identities. The searched
    // alias is outside the first twenty stored aliases.
    const aliases=['ABC-001', ...Array.from({length:20},(_,i)=>'000'+i), 'abc-001'];
    const fetch=jest.fn().mockResolvedValue(page([{...product,barcodes:aliases}]));
    setClient(fetch);
    const v=render(session(),scheme);
    const nodes=(testID:string)=>v.renderer.root.findAllByProps({testID});
    const row=()=>v.button('internal-terminal-local-select-'+productId);
    const filter=(value:string)=>act(()=>nodes('internal-terminal-local-filter')
      .find(x=>typeof x.props.onChangeText==='function')!.props.onChangeText(value));
    try {
      v.type('abc-001');
      await act(async()=>{v.button('internal-terminal-search-submit').props.onPress();});
      expect(row().props.accessibilityLabel).toContain(', abc-001');
      expect(nodes('internal-terminal-local-selection')).toHaveLength(0);
      act(()=>row().props.onPress());
      expect(nodes('internal-terminal-alias-abc-001').length).toBeGreaterThan(0);
      expect(nodes('internal-terminal-alias-00019')).toHaveLength(0);
      filter('ABC-001');
      expect(nodes('internal-terminal-local-selection')).toHaveLength(0);
      expect(row().props.accessibilityLabel).toContain(', ABC-001');
      act(()=>row().props.onPress());
      expect(nodes('internal-terminal-alias-abc-001')).toHaveLength(0);
      filter('abc-001');
      expect(row().props.accessibilityLabel).toContain(', abc-001');
      act(()=>row().props.onPress());
      expect(nodes('internal-terminal-alias-abc-001').length).toBeGreaterThan(0);
      filter('Elma');
      expect(row().props.accessibilityLabel).toContain(', abc-001');
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(nodes('catalog-add-button')).toHaveLength(0);
    } finally {v.dispose();}
  },
);

test.each(['light','dark'] as const)(
  '%s consumed and disabled search actions cannot replay or replace newer result pages',
  async scheme => {
    const makeRows = (start: number, count: number): InternalProductListItem[] =>
      Array.from({length:count},(_,i)=>({
        id:String(start+i).padStart(8,'0')+'-0000-4000-8000-000000000001',
        sku:'S'+(start+i),description:'Elma '+(start+i),barcodes:['00'+(start+i)],
      }));
    const first=makeRows(1,20),second=makeRows(21,20),last=makeRows(41,1);
    let resolve!: (response: ReturnType<typeof page>) => void;
    const pending=new Promise<ReturnType<typeof page>>(r=>{resolve=r;});
    const fetch=jest.fn().mockResolvedValue(page([product]))
      .mockResolvedValueOnce(page(first,0,true))
      .mockReturnValueOnce(pending)
      .mockResolvedValueOnce(page(last,2,false));
    setClient(fetch);
    const v=render(session(),scheme);
    const submit=()=>v.button('internal-terminal-search-submit').props.onPress as ()=>void;
    const enter=()=>v.renderer.root.findByProps({testID:'internal-terminal-search-input'})
      .props.onSubmitEditing as ()=>void;
    const more=()=>v.button('internal-terminal-search-more').props.onPress as ()=>void;
    const rows=(id:string)=>v.renderer.root.findAllByProps({
      testID:'internal-terminal-search-item-'+id,
    });
    try {
      v.type('Elma');
      const originalSubmit=submit(),originalEnter=enter();
      await act(async()=>{originalSubmit();});
      await act(async()=>{originalSubmit();originalEnter();});
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(rows(first[0].id).length).toBeGreaterThan(0);
      const firstMore=more();
      act(()=>firstMore());
      expect(fetch).toHaveBeenCalledTimes(2);
      const disabledSubmit=submit(),disabledEnter=enter();
      await act(async()=>{resolve(page(second,1,true));await pending;});
      await act(async()=>{firstMore();disabledSubmit();disabledEnter();});
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(rows(second[0].id).length).toBeGreaterThan(0);
      const secondMore=more();
      await act(async()=>{secondMore();});
      expect(fetch.mock.calls.map(args=>args[0].page)).toEqual([0,1,2]);
      act(()=>v.button('internal-terminal-local-select-'+last[0].id).props.onPress());
      await act(async()=>{
        firstMore();secondMore();originalSubmit();originalEnter();disabledEnter();
      });
      expect(fetch).toHaveBeenCalledTimes(3);
      expect(rows(first[0].id).length).toBeGreaterThan(0);
      expect(rows(second[0].id).length).toBeGreaterThan(0);
      expect(rows(last[0].id).length).toBeGreaterThan(0);
      expect(v.button('internal-terminal-local-select-'+last[0].id)
        .props.accessibilityState.selected).toBe(true);
      const preview=v.renderer.root.findAllByProps({
        testID:'internal-terminal-local-selection',
      })[0];
      expect(preview).toBeDefined();
      expect(preview.findAll(node=>Array.isArray(node.props.children) &&
        node.props.children.join('') === 'Yalnız kimlik önizlemesi: Elma 41').length)
        .toBeGreaterThan(0);
      await act(async()=>{submit()();});
      expect(fetch.mock.calls.map(args=>args[0].page)).toEqual([0,1,2,0]);
      expect(v.rows().length).toBeGreaterThan(0);
      expect(rows(last[0].id)).toHaveLength(0);
    } finally {v.dispose();}
  },
);

test('consumed search action stays retired after failure but a fresh retry works',async()=>{
  const fetch=jest.fn().mockRejectedValueOnce(new PosApiFailure('TIMEOUT'))
    .mockResolvedValue(page([product]));
  setClient(fetch);
  const v=render();
  try {
    v.type('Elma');
    const oldSubmit=v.button('internal-terminal-search-submit').props.onPress as ()=>void;
    await act(async()=>{oldSubmit();});
    expect(v.notice().length).toBeGreaterThan(0);
    await act(async()=>{oldSubmit();});
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(v.rows()).toHaveLength(0);
    await act(async()=>{v.button('internal-terminal-search-submit').props.onPress();});
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(v.rows().length).toBeGreaterThan(0);
    expect(v.notice()).toHaveLength(0);
  } finally {v.dispose();}
});

function barcodeClient(lookup: jest.Mock) {
  const search = jest.fn();
  const legacy = jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    lookupInternalCatalog: lookup, searchInternalCatalog: search, lookupCatalog: legacy,
  } as unknown as ReturnType<typeof createPosApiClient>);
  return {search, legacy};
}
const matched = (barcode: string) => ({
  status: 'FOUND', item: {barcode, stockCode: 'ELMA.01', description: 'Yeşil Elma'},
});

test.each(['light', 'dark'] as const)(
  '%s explicit exact mode handles a scanner edit + Enter once, without fallback or basket',
  async scheme => {
    const lookup = jest.fn().mockResolvedValue(matched('0007'));
    const {search, legacy} = barcodeClient(lookup);
    const v = render(session(), scheme);
    try {
      act(() => v.button('internal-terminal-exact-mode').props.onPress());
      expect(lookup).not.toHaveBeenCalled();
      const input = v.renderer.root.findByProps({testID:'internal-terminal-search-input'}).props;
      const enter = () => input.onSubmitEditing({nativeEvent:{text:'0007'}});
      await act(async () => {input.onChangeText('0007'); enter(); enter();});
      await act(async () => {enter();});
      expect(lookup).toHaveBeenCalledTimes(1);
      expect(lookup).toHaveBeenCalledWith({
        accessToken:'MEMORY_A', merchantId, storeId, terminalId, barcode:'0007',
      });
      const ui = JSON.stringify(v.renderer.toJSON());
      expect(ui).toContain('Barkod: 0007');
      expect(ui).toContain('SKU: ELMA.01');
      expect(ui).toContain('Yeşil Elma');
      expect(ui).not.toMatch(/catalog-add-button|internal-terminal-search-more/);
      expect(legacy).not.toHaveBeenCalled();
      expect(search).not.toHaveBeenCalled();
      v.type('0008');
      expect(JSON.stringify(v.renderer.toJSON())).not.toContain('Yeşil Elma');
    } finally {v.dispose();}
  },
);

test('single-character exact lookup distinguishes NOT_FOUND, denied, disabled and mismatched reads', async () => {
  const lookup = jest.fn().mockResolvedValueOnce({status:'NOT_FOUND',item:null})
    .mockRejectedValueOnce(new PosApiFailure('FORBIDDEN',403))
    .mockRejectedValueOnce(new PosApiFailure('HTTP_ERROR',404))
    .mockResolvedValueOnce(matched('different'))
    .mockRejectedValueOnce(new PosApiFailure('TIMEOUT'));
  const {search, legacy} = barcodeClient(lookup);
  const v = render(session('MANAGER'));
  try {
    act(() => v.button('internal-terminal-exact-mode').props.onPress());
    for (const raw of ['', ' 12', '1 2', '😀', '1\n2', 'x'.repeat(65)]) {
      v.type(raw);
      expect(v.button('internal-terminal-search-submit').props.disabled).toBe(true);
      await act(async () => {v.button('internal-terminal-search-submit').props.onPress();});
    }
    expect(lookup).not.toHaveBeenCalled();
    v.type('0');
    for (const text of ['bulunamadı','yetkisi geçersiz','sunucuda kapalı',
      'kimliği doğrulanamadı','Bağlantı yok']) {
      await act(async () => {v.button('internal-terminal-search-submit').props.onPress();});
      const ui = JSON.stringify(v.renderer.toJSON());
      expect(ui).toContain(text);
      expect(ui).not.toContain('Yeşil Elma');
    }
    expect(lookup).toHaveBeenCalledTimes(5);
    expect(search).not.toHaveBeenCalled();
    expect(legacy).not.toHaveBeenCalled();
  } finally {v.dispose();}
});

test('switching modes twice or terminals revokes old scan handlers and delayed identity', async () => {
  let finish!: (value: ReturnType<typeof matched>) => void;
  const wait = new Promise<ReturnType<typeof matched>>(resolve => {finish = resolve;});
  const lookup = jest.fn().mockReturnValue(wait);
  const {search} = barcodeClient(lookup);
  const owner = session('OWNER');
  const v = render(owner);
  const toggle = () => act(() => v.button('internal-terminal-exact-mode').props.onPress());
  try {
    toggle();
    v.type('0007');
    const old = v.renderer.root.findByProps({testID:'internal-terminal-search-input'}).props;
    act(() => {old.onSubmitEditing();});
    toggle();
    toggle();
    v.type('0007');
    await act(async () => {old.onSubmitEditing(); finish(matched('0007')); await wait;});
    expect(JSON.stringify(v.renderer.toJSON())).not.toContain('Yeşil Elma');
    const press = v.button('internal-terminal-search-submit').props.onPress;
    v.update(owner, store, 'f99f1ed9-a3ab-4fb2-8f5d-6effc79c660d');
    await act(async () => {press();});
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(search).not.toHaveBeenCalled();
  } finally {v.dispose();}
});

test.each(['light','dark'] as const)(
  '%s selected alias pre-fills exact mode once without an implicit request or a basket action',
  async scheme => {
    const aliases = Array.from({length:21}, (_,i) => '000' + String(i).padStart(2,'0'));
    const chosen = aliases[20];
    const lookup = jest.fn().mockResolvedValue(matched(chosen));
    const {search,legacy} = barcodeClient(lookup);
    search.mockResolvedValue(page([{...product,barcodes:aliases}]));
    const v = render(session(),scheme);
    const press = (id:string) => v.button('internal-terminal-' + id).props.onPress();
    try {
      v.type('Elma');
      await act(async () => {press('search-submit');});
      act(() => {press('local-select-' + productId);});
      expect(v.renderer.root.findAllByProps({
        testID:'internal-terminal-use-alias-' + chosen,
      })).toHaveLength(0);
      act(() => {press('alias-more');});
      const useCode = v.button('internal-terminal-use-alias-' + chosen).props.onPress;
      act(() => {useCode(); useCode();});
      const input = v.renderer.root.findByProps({testID:'internal-terminal-search-input'});
      expect(input.props.value).toBe(chosen);
      expect(v.button('internal-terminal-exact-mode').props.accessibilityState.checked).toBe(true);
      expect(v.rows()).toHaveLength(0);
      expect(lookup).not.toHaveBeenCalled();
      expect(search).toHaveBeenCalledTimes(1);
      await act(async () => {press('search-submit');});
      expect(lookup).toHaveBeenCalledTimes(1);
      expect(lookup).toHaveBeenCalledWith({
        accessToken:'MEMORY_A',merchantId,storeId,terminalId,barcode:chosen,
      });
      expect(legacy).not.toHaveBeenCalled();
      expect(JSON.stringify(v.renderer.toJSON())).toContain('Barkod: ' + chosen);
      expect(v.renderer.root.findAllByProps({testID:'catalog-add-button'})).toHaveLength(0);
    } finally {v.dispose();}
  },
);

test('reselecting A after B, filtering and terminal changes retire stale alias actions', async () => {
  const lookup = jest.fn();
  const {search} = barcodeClient(lookup);
  const pear = {...product,id:'17709d58-5d03-49cb-a66d-074b60a1d2a7',sku:'SKU-PEAR',barcodes:['0023']};
  search.mockResolvedValue(page([product,pear]));
  const actor = session();
  const v = render(actor);
  const choose = (id:string) => v.button('internal-terminal-local-select-' + id).props.onPress();
  const pick = () => v.button('internal-terminal-use-alias-' + product.barcodes[0]).props.onPress;
  const field = () => v.renderer.root.findByProps({testID:'internal-terminal-search-input'}).props;
  try {
    v.type('Elma');
    await act(async () => {v.button('internal-terminal-search-submit').props.onPress();});
    act(() => {choose(productId);});
    const first = pick();
    act(() => {choose(pear.id);});
    act(() => {choose(productId);});
    act(() => {first();});
    expect(field().value).toBe('Elma');
    const second = pick();
    act(() => {
      v.renderer.root.findByProps({testID:'internal-terminal-local-filter'}).props.onChangeText('SKU');
      second();
    });
    expect(field().value).toBe('Elma');
    act(() => {choose(productId);});
    const last = pick();
    v.update(actor,store,'be7ce045-4323-41ed-b7a6-12604f4a495b');
    act(() => {last();});
    expect(field().value).toBe('');
    expect(v.button('internal-terminal-exact-mode').props.accessibilityState.checked).toBe(false);
    expect(lookup).not.toHaveBeenCalled();
    expect(search).toHaveBeenCalledTimes(1);
  } finally {v.dispose();}
});

test.each(['light', 'dark'] as const)(
  '%s clear removes results and retires old clear, edit and submit callbacks',
  async scheme => {
    const fetch = jest.fn().mockResolvedValue(page([product]));
    setClient(fetch);
    const v = render(session(), scheme);
    const field = () => v.renderer.root.findByProps({testID:'internal-terminal-search-input'}).props;
    const clear = () => v.button('internal-terminal-search-clear').props;
    try {
      const disabledClear = clear().onPress;
      expect(clear().disabled).toBe(true);
      v.type('Elma');
      await act(async () => {v.button('internal-terminal-search-submit').props.onPress();});
      act(() => {v.button('internal-terminal-local-select-'+productId).props.onPress();});
      expect(v.rows().length).toBeGreaterThan(0);
      act(() => {disabledClear();});
      expect(field().value).toBe('Elma');
      const staleField = field(), staleClear = clear().onPress;
      act(() => {staleClear(); staleClear(); staleField.onChangeText('Armut');});
      expect(field().value).toBe('');
      expect(v.rows()).toHaveLength(0);
      expect(v.renderer.root.findAllByProps({testID:'internal-terminal-local-selection'})).toHaveLength(0);
      v.type('Armut');
      await act(async () => {staleClear(); staleField.onChangeText('Elma'); staleField.onSubmitEditing();});
      expect(field().value).toBe('Armut');
      expect(fetch).toHaveBeenCalledTimes(1);
      await act(async () => {v.button('internal-terminal-search-submit').props.onPress();});
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(fetch.mock.calls[1][0].query).toBe('Armut');
    } finally {v.dispose();}
  },
);

test('clear during an exact barcode read discards late identity and preserves exact mode', async () => {
  let finish!: (result: ReturnType<typeof matched>) => void;
  const pending = new Promise<ReturnType<typeof matched>>(resolve => {finish = resolve;});
  const lookup = jest.fn().mockReturnValueOnce(pending)
    .mockRejectedValueOnce(new PosApiFailure('TIMEOUT'))
    .mockResolvedValueOnce(matched('0008'));
  const {search, legacy} = barcodeClient(lookup);
  const v = render();
  const field = () => v.renderer.root.findByProps({testID:'internal-terminal-search-input'}).props;
  const press = (id: string) => v.button('internal-terminal-search-'+id).props.onPress();
  try {
    act(() => {v.button('internal-terminal-exact-mode').props.onPress();});
    v.type('0007');
    act(() => {press('submit');});
    expect(lookup).toHaveBeenCalledTimes(1);
    const old = field();
    expect(v.button('internal-terminal-search-clear').props.disabled).toBe(false);
    act(() => {press('clear'); old.onChangeText('0007');});
    await act(async () => {finish(matched('0007')); await pending;});
    expect(field().value).toBe('');
    expect(v.renderer.root.findAllByProps({testID:'internal-terminal-exact-result'})).toHaveLength(0);
    expect(v.button('internal-terminal-exact-mode').props.accessibilityState.checked).toBe(true);
    v.type('0008');
    await act(async () => {press('submit');});
    expect(v.notice().length).toBeGreaterThan(0);
    act(() => {press('clear');});
    expect(v.notice()).toHaveLength(0);
    v.type('0008');
    await act(async () => {press('submit');});
    expect(lookup).toHaveBeenCalledTimes(3);
    expect(lookup.mock.calls[2][0].barcode).toBe('0008');
    expect(v.renderer.root.findAllByProps({testID:'internal-terminal-exact-result'}).length).toBeGreaterThan(0);
    expect(search).not.toHaveBeenCalled();
    expect(legacy).not.toHaveBeenCalled();
  } finally {v.dispose();}
});


test.each(['light', 'dark'] as const)(
  '%s: local result filter survives an appended page but not a new search',
  async scheme => {
    const first: InternalProductListItem[] = Array.from({length:20}, (_, i) => ({
      id: String(i+1).padStart(8,'0')+'-0000-4000-8000-000000000001',
      sku: 'SKU-'+i, description: i === 0 ? 'Elma İçecek' : 'Elma '+i,
      barcodes: ['000'+i],
    }));
    const next: InternalProductListItem = {
      id: '00000021-0000-4000-8000-000000000001',
      sku: 'SKU-20', description: 'İçecek 20', barcodes: ['00020'],
    };
    const fetch = jest.fn().mockResolvedValueOnce(page(first,0,true))
      .mockResolvedValueOnce(page([next],1,false))
      .mockResolvedValueOnce(page(first,0,true));
    setClient(fetch);
    const v = render(session(),scheme);
    const nodes = (testID:string) => v.renderer.root.findAllByProps({testID});
    const filter = () => nodes('internal-terminal-local-filter')
      .find(n => typeof n.props.onChangeText === 'function')!.props;
    const clear = () => v.button('internal-terminal-local-clear').props;
    const rows = (id:string) => nodes('internal-terminal-search-item-'+id);
    const count = () => nodes('internal-terminal-local-count')
      .find(n => n.props.accessibilityLiveRegion === 'polite')!.props.children;
    try {
      v.type('Elma');
      await act(async () => {v.button('internal-terminal-search-submit').props.onPress();});
      const disabledClear = clear().onPress;
      expect(clear().disabled).toBe(true);
      act(() => {filter().onChangeText('içecek');});
      expect(count()).toBe('1 / 20 yüklenen ürün');
      expect(rows(first[1].id)).toHaveLength(0);
      act(() => {disabledClear();});
      expect(filter().value).toBe('içecek');
      act(() => {v.button('internal-terminal-local-select-'+first[0].id).props.onPress();});
      expect(nodes('internal-terminal-local-selection').length).toBeGreaterThan(0);
      const oldEdit = filter().onChangeText;
      const oldClear = clear().onPress;
      const oldRow = v.button('internal-terminal-local-select-'+first[0].id).props.onPress;
      await act(async () => {v.button('internal-terminal-search-more').props.onPress();});
      expect(filter().value).toBe('içecek');
      expect(count()).toBe('2 / 21 yüklenen ürün');
      expect(rows(next.id).length).toBeGreaterThan(0);
      expect(nodes('internal-terminal-local-selection')).toHaveLength(0);
      act(() => {oldEdit('Elma'); oldClear(); oldRow();});
      expect(filter().value).toBe('içecek');
      expect(nodes('internal-terminal-local-selection')).toHaveLength(0);

      act(() => {clear().onPress();});
      expect(filter().value).toBe('');
      expect(count()).toBe('21 / 21 yüklenen ürün');
      expect(fetch).toHaveBeenCalledTimes(2);
      act(() => {filter().onChangeText('içecek');});
      await act(async () => {v.button('internal-terminal-search-submit').props.onPress();});
      expect(filter().value).toBe('');
      expect(count()).toBe('20 / 20 yüklenen ürün');
      expect(fetch.mock.calls.map(args => args[0].page)).toEqual([0,1,0]);
      expect(fetch.mock.calls.map(args => args[0].query)).toEqual(['Elma','Elma','Elma']);
      expect(nodes('catalog-add-button')).toHaveLength(0);
    } finally {v.dispose();}
  },
);
