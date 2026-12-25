import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import IdentityDraftPanel from '../src/features/catalog/IdentityDraftPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient, type IdentityDraftSnapshot} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot, PosStoreSelection} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const merchantId = '47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const storeId = 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const terminalId = '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a';
const userId = 'd05a5ddd-7aa0-44e8-9c84-e28e28c2e470';
const draftId = '7824fb0d-f924-491d-9c75-92c546fbb936';
const item = {barcode: '0869000000001', stockCode: 'SKU-1', description: 'Ürün', quantity: 2};
const session: PosSessionSnapshot = {
  accessToken: 'jwt-draft-test',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Cashier'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Market', role: 'CASHIER',
    stores: [{id: storeId, name: 'Merkez', code: 'MERKEZ'}],
  }]},
};
const store: PosStoreSelection = {merchantId, storeId, merchantName: 'Market', storeName: 'Merkez'};
const snapshot = {
  draftId, merchantId, storeId, terminalId, version: 1 as const,
  status: 'UNPRICED' as const, items: [item], updatedAt: '2026-11-21T12:00:00Z',
};

function render(
  lines: typeof item[] = [item],
  onReplace: (rows: typeof item[]) => void = jest.fn(),
  adoptedDraft: IdentityDraftSnapshot | null = null,
  deletedDraftId: string | null = null,
) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  function component(rows: typeof lines) {
    return <IdentityDraftPanel
      palette={getPosPalette('light')}
      baseUrl="https://pos.example.test"
      session={session} store={store} terminalId={terminalId}
      lines={rows} onReplace={onReplace} adoptedDraft={adoptedDraft}
      deletedDraftId={deletedDraftId}
    />;
  }
  act(() => {renderer = ReactTestRenderer.create(component(lines));});
  function button(id: string) {
    const node = renderer.root.findAllByProps({testID: id})
      .find(item => typeof item.props.onPress === 'function');
    expect(node).toBeDefined();
    return node!;
  }
  return {renderer, button, update: (next: typeof lines) => {
    act(() => {renderer.update(component(next));});
  }, onReplace};
}

test('save then update uses server-issued id and optimistic version, no money fields', async () => {
  const saveIdentityDraft = jest.fn()
    .mockResolvedValueOnce(snapshot)
    .mockResolvedValueOnce({...snapshot, version: 2, items: [{...item, quantity: 5}]});
  jest.mocked(createPosApiClient).mockReturnValue({
    saveIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render();
  await act(async () => {view.button('identity-draft-save').props.onPress();});
  expect(saveIdentityDraft).toHaveBeenCalledTimes(1);
  expect(saveIdentityDraft).toHaveBeenNthCalledWith(1, {
    accessToken: session.accessToken, merchantId, storeId, terminalId,
    lines: [item],
  });
  expect(view.renderer.root.findByProps({testID: 'identity-draft-version'}).props.children)
    .toContain('1');
  expect(view.renderer.root.findByProps({testID: 'identity-draft-save-status'}).props.children)
    .toContain('son kaydedilen');

  const changed = {...item, quantity: 5};
  view.update([changed]);
  expect(view.renderer.root.findByProps({testID: 'identity-draft-save-status'}).props.children)
    .toContain('Kaydedilmemiş');
  await act(async () => {view.button('identity-draft-save').props.onPress();});
  expect(saveIdentityDraft).toHaveBeenNthCalledWith(2, {
    accessToken: session.accessToken, merchantId, storeId, terminalId,
    draftId, expectedVersion: 1, lines: [changed],
  });
  expect(view.renderer.root.findByProps({testID: 'identity-draft-version'}).props.children)
    .toContain('2');
  expect(view.renderer.root.findByProps({testID: 'identity-draft-save-status'}).props.children)
    .toContain('son kaydedilen');
  act(() => view.renderer.unmount());
});

test('restore explicitly confirms overwriting local basket, then applies only unpriced lines', async () => {
  const recentIdentityDraft = jest.fn().mockResolvedValue(snapshot);
  jest.mocked(createPosApiClient).mockReturnValue({
    recentIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onReplace = jest.fn();
  const view = render([item], onReplace);
  await act(async () => {view.button('identity-draft-restore').props.onPress();});
  expect(recentIdentityDraft).not.toHaveBeenCalled();
  expect(onReplace).not.toHaveBeenCalled();
  expect(view.button('identity-draft-restore').findAllByType(
    require('react-native').Text)[0].props.children).toContain('Listeyi değiştirip');
  await act(async () => {view.button('identity-draft-restore').props.onPress();});
  expect(recentIdentityDraft).toHaveBeenCalledWith({
    accessToken: session.accessToken, merchantId, storeId, terminalId,
  });
  expect(onReplace).toHaveBeenCalledTimes(1);
  expect(onReplace).toHaveBeenCalledWith([item]);
  act(() => view.renderer.unmount());
});

test('empty basket permits restore but disallows saving an empty draft', async () => {
  const recentIdentityDraft = jest.fn().mockResolvedValue(snapshot);
  jest.mocked(createPosApiClient).mockReturnValue({
    recentIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render([]);
  expect(view.button('identity-draft-save').props.disabled).toBe(true);
  await act(async () => {view.button('identity-draft-restore').props.onPress();});
  expect(recentIdentityDraft).toHaveBeenCalledTimes(1);
  act(() => view.renderer.unmount());
});

test('failed save never marks unsaved changes as server-acknowledged', async () => {
  const saveIdentityDraft = jest.fn()
    .mockResolvedValueOnce(snapshot)
    .mockRejectedValueOnce(new Error('transport interrupted'));
  jest.mocked(createPosApiClient).mockReturnValue({
    saveIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render();
  await act(async () => {view.button('identity-draft-save').props.onPress();});
  const changed = {...item, quantity: 8};
  view.update([changed]);
  await act(async () => {view.button('identity-draft-save').props.onPress();});
  expect(view.renderer.root.findByProps({testID: 'identity-draft-save-status'}).props.children)
    .toContain('Kaydedilmemiş');
  expect(view.renderer.root.findByProps({testID: 'identity-draft-version'}).props.children)
    .toContain('1');
  act(() => view.renderer.unmount());
});

test('restored version is acknowledged only when parent applies server lines', async () => {
  jest.mocked(createPosApiClient).mockReturnValue({
    recentIdentityDraft: jest.fn().mockResolvedValue(snapshot),
  } as unknown as ReturnType<typeof createPosApiClient>);
  const restored: typeof item[] = [];
  const view = render([], rows => restored.splice(0, restored.length, ...rows));
  await act(async () => {view.button('identity-draft-restore').props.onPress();});
  expect(restored).toEqual([item]);
  view.update([item]);
  expect(view.renderer.root.findByProps({testID: 'identity-draft-save-status'}).props.children)
    .toContain('son kaydedilen');
  view.update([{...item, quantity: 7}]);
  expect(view.renderer.root.findByProps({testID: 'identity-draft-save-status'}).props.children)
    .toContain('Kaydedilmemiş');
  act(() => view.renderer.unmount());
});

test('after restoring historical draft, next save updates that exact ID with its version', async () => {
  const historical = {...snapshot, version: 4};
  const saveIdentityDraft = jest.fn().mockResolvedValue({...snapshot, version: 5});
  jest.mocked(createPosApiClient).mockReturnValue({
    saveIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render([item], jest.fn(), historical);
  expect(view.renderer.root.findByProps({testID:'identity-draft-version'}).props.children)
    .toContain('4');
  expect(view.renderer.root.findByProps({testID:'identity-draft-save-status'}).props.children)
    .toContain('son kaydedilen');
  await act(async () => {view.button('identity-draft-save').props.onPress();});
  expect(saveIdentityDraft).toHaveBeenCalledTimes(1);
  expect(saveIdentityDraft).toHaveBeenCalledWith({
    accessToken:session.accessToken, merchantId,storeId,terminalId,
    draftId,expectedVersion:4,lines:[item],
  });
  expect(view.renderer.root.findByProps({testID:'identity-draft-version'}).props.children)
    .toContain('5');
  act(() => view.renderer.unmount());
});

test('different save creates fresh independent draft and subsequent save targets new ID', async () => {
  const oldDraft = {...snapshot, version: 4};
  const newDraftId = '399f7bc9-3d72-4f9d-b595-47dc982fd985';
  const separate = {...snapshot, draftId: newDraftId, version: 1};
  const saveIdentityDraft = jest.fn()
    .mockResolvedValueOnce(separate)
    .mockResolvedValueOnce({...separate, version: 2, items: [{...item, quantity: 7}]});
  jest.mocked(createPosApiClient).mockReturnValue({
    saveIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render([item], jest.fn(), oldDraft);
  await act(async () => {view.button('identity-draft-save-as').props.onPress();});
  expect(saveIdentityDraft).toHaveBeenNthCalledWith(1, {
    accessToken: session.accessToken, merchantId, storeId, terminalId, lines: [item],
  });
  expect(view.renderer.root.findByProps({testID: 'identity-draft-notice'}).props.children)
    .toContain('Eski taslak korunuyor');
  expect(view.renderer.root.findByProps({testID: 'identity-draft-version'}).props.children)
    .toContain('1');
  const edited = {...item, quantity: 7};
  view.update([edited]);
  await act(async () => {view.button('identity-draft-save').props.onPress();});
  expect(saveIdentityDraft).toHaveBeenNthCalledWith(2, {
    accessToken: session.accessToken, merchantId, storeId, terminalId,
    draftId: newDraftId, expectedVersion: 1, lines: [edited],
  });
  expect(saveIdentityDraft).toHaveBeenCalledTimes(2);
  expect(view.renderer.root.findByProps({testID: 'identity-draft-version'}).props.children)
    .toContain('2');
  act(() => view.renderer.unmount());
});

test('different save cannot create an empty or unauthorized draft', () => {
  const view = render([]);
  expect(view.button('identity-draft-save-as').props.disabled).toBe(true);
  act(() => view.renderer.unmount());
});

test('deleted active server draft clears its ID, leaving local products for a new POST', async () => {
  const oldDraft = {...snapshot, version: 4};
  const newId = '399f7bc9-3d72-4f9d-b595-47dc982fd985';
  const saveIdentityDraft = jest.fn().mockResolvedValue({...snapshot,draftId:newId,version:1});
  jest.mocked(createPosApiClient).mockReturnValue({
    saveIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render([item],jest.fn(),oldDraft,draftId);
  expect(view.renderer.root.findAllByProps({testID:'identity-draft-version'})).toHaveLength(0);
  await act(async()=>{view.button('identity-draft-save').props.onPress();});
  expect(saveIdentityDraft).toHaveBeenCalledWith({
    accessToken:session.accessToken,merchantId,storeId,terminalId,lines:[item],
  });
  expect(view.renderer.root.findByProps({testID:'identity-draft-version'}).props.children)
    .toContain('1');
  act(()=>view.renderer.unmount());
});


test.each(['light', 'dark'] as const)(
  '%s: retained old save and restore buttons cannot send earlier JWT after scope switch',
  async color => {
    const saveIdentityDraft = jest.fn().mockResolvedValue(snapshot);
    const recentIdentityDraft = jest.fn().mockResolvedValue(snapshot);
    jest.mocked(createPosApiClient).mockReturnValue({
      saveIdentityDraft, recentIdentityDraft,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onReplace = jest.fn();
    const shared = {
      palette: getPosPalette(color), store, terminalId,
      lines: [item], onReplace,
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <IdentityDraftPanel {...shared} session={session}
        baseUrl="https://old-pos.example.test"/>,
    );});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      const staleSave = button('identity-draft-save').props.onPress;
      const staleSeparate = button('identity-draft-save-as').props.onPress;
      const staleRestore = button('identity-draft-restore').props.onPress;
      act(() => {renderer.update(<IdentityDraftPanel {...shared}
        session={{...session, accessToken: 'NEXT_SESSION_JWT'}}
        baseUrl="https://next-pos.example.test"/>);});
      await act(async () => {
        staleSave();
        staleSeparate();
        staleRestore();
      });
      expect(saveIdentityDraft).not.toHaveBeenCalled();
      expect(recentIdentityDraft).not.toHaveBeenCalled();
      expect(onReplace).not.toHaveBeenCalled();
      await act(async () => {button('identity-draft-save').props.onPress();});
      expect(saveIdentityDraft).toHaveBeenCalledTimes(1);
      expect(saveIdentityDraft).toHaveBeenCalledWith({
        accessToken: 'NEXT_SESSION_JWT', merchantId, storeId, terminalId,
        lines: [item],
      });
    } finally {act(() => renderer.unmount());}
  },
);


test.each([
  ['light', 'save'], ['dark', 'save'],
  ['light', 'restore'], ['dark', 'restore'],
] as const)(
  '%s: stale %s failure cannot overwrite replacement operator saved state',
  async (scheme, operation) => {
    let rejectOld!: (reason: Error) => void;
    const oldRequest = new Promise<never>((_resolve, reject) => {
      rejectOld = reject;
    });
    const saveIdentityDraft = jest.fn()
      .mockImplementationOnce(() => operation === 'save'
        ? oldRequest : Promise.resolve(snapshot))
      .mockResolvedValue(snapshot);
    const recentIdentityDraft = jest.fn()
      .mockImplementationOnce(() => oldRequest);
    jest.mocked(createPosApiClient).mockReturnValue({
      saveIdentityDraft, recentIdentityDraft,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onReplace = jest.fn();
    const shared = {
      palette: getPosPalette(scheme), store, terminalId,
      lines: [item], onReplace,
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <IdentityDraftPanel {...shared} session={session}
        baseUrl="https://previous.example.test"/>,
    );});
    const button = (id: string) => renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      if (operation === 'restore') {
        act(() => {button('identity-draft-restore').props.onPress();});
      }
      act(() => {button(operation === 'save'
        ? 'identity-draft-save' : 'identity-draft-restore').props.onPress();});
      expect(operation === 'save'
        ? saveIdentityDraft : recentIdentityDraft).toHaveBeenCalledTimes(1);
      act(() => {renderer.update(<IdentityDraftPanel {...shared}
        session={{...session, accessToken: 'NEW_OPERATOR_JWT'}}
        baseUrl="https://new.example.test"/>);});
      await act(async () => {button('identity-draft-save').props.onPress();});
      const newRequest = saveIdentityDraft.mock.calls[saveIdentityDraft.mock.calls.length - 1]?.[0];
      expect(newRequest).toEqual({
        accessToken: 'NEW_OPERATOR_JWT', merchantId, storeId, terminalId,
        lines: [item],
      });
      expect(renderer.root.findByProps({
        testID: 'identity-draft-notice',
      }).props.children).toContain('sunucuya kaydedildi');
      await act(async () => {rejectOld(new Error('previous operator timeout'));});
      expect(renderer.root.findByProps({
        testID: 'identity-draft-notice',
      }).props.children).toContain('sunucuya kaydedildi');
      expect(renderer.root.findByProps({
        testID: 'identity-draft-version',
      }).props.children).toContain('1');
      expect(onReplace).not.toHaveBeenCalled();
    } finally {act(() => renderer.unmount());}
  },
);


test.each(['light', 'dark'] as const)(
  '%s: old last-draft restore confirmation cannot consume a reopened same-basket intent',
  async scheme => {
    const recentIdentityDraft = jest.fn().mockResolvedValue(snapshot);
    jest.mocked(createPosApiClient).mockReturnValue({
      recentIdentityDraft,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onReplace = jest.fn();
    const shared = {palette: getPosPalette(scheme), baseUrl: 'https://pos.example.test',
      session, store, terminalId, onReplace};
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    const renderLines = (rows: typeof item[]) =>
      <IdentityDraftPanel {...shared} lines={rows}/>;
    act(() => {renderer = ReactTestRenderer.create(renderLines([item]));});
    const button = () => renderer.root.findAllByProps({testID: 'identity-draft-restore'})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      const staleFirst = button().props.onPress;
      act(() => {staleFirst(); staleFirst();});
      expect(recentIdentityDraft).not.toHaveBeenCalled();
      const staleConfirm = button().props.onPress;
      // Local basket changed and then returned to exactly the same JSON.
      act(() => renderer.update(renderLines([{...item, quantity: 3}])));
      act(() => renderer.update(renderLines([{...item}])));
      act(() => {button().props.onPress();});
      expect(recentIdentityDraft).not.toHaveBeenCalled();
      await act(async () => {staleConfirm(); staleFirst();});
      expect(recentIdentityDraft).not.toHaveBeenCalled();
      expect(onReplace).not.toHaveBeenCalled();
      // Only the current, latest two-step confirmation may read and replace.
      await act(async () => {button().props.onPress();});
      expect(recentIdentityDraft).toHaveBeenCalledTimes(1);
      expect(recentIdentityDraft).toHaveBeenCalledWith({
        accessToken: session.accessToken, merchantId, storeId, terminalId,
      });
      expect(onReplace).toHaveBeenCalledTimes(1);
      expect(onReplace).toHaveBeenCalledWith([item]);
    } finally {act(() => renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: old nonempty-basket restore confirmation cannot become an empty-basket one-tap restore',
  async scheme => {
    const recentIdentityDraft = jest.fn().mockResolvedValue(snapshot);
    jest.mocked(createPosApiClient).mockReturnValue({
      recentIdentityDraft,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const onReplace = jest.fn();
    const shared = {palette: getPosPalette(scheme), baseUrl: 'https://pos.example.test',
      session, store, terminalId, onReplace};
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    const renderLines = (rows: typeof item[]) =>
      <IdentityDraftPanel {...shared} lines={rows}/>;
    act(() => {renderer = ReactTestRenderer.create(renderLines([item]));});
    const button = () => renderer.root.findAllByProps({testID: 'identity-draft-restore'})
      .find(node => typeof node.props.onPress === 'function')!;
    try {
      act(() => {button().props.onPress();});
      const oldConfirm = button().props.onPress;
      act(() => renderer.update(renderLines([])));
      await act(async () => {oldConfirm();});
      expect(recentIdentityDraft).not.toHaveBeenCalled();
      expect(onReplace).not.toHaveBeenCalled();
      await act(async () => {button().props.onPress();});
      expect(recentIdentityDraft).toHaveBeenCalledTimes(1);
      expect(onReplace).toHaveBeenCalledWith([item]);
    } finally {act(() => renderer.unmount());}
  },
);


test('exhausted draft remains intact and only explicit save-as creates a fresh revision', async () => {
  const exhausted = {...snapshot, version:2147483647};
  const changed = {...item, quantity:3};
  const freshId = '399f7bc9-3d72-4f9d-b595-47dc982fd985';
  const saveIdentityDraft = jest.fn().mockResolvedValueOnce({
    ...snapshot,draftId:freshId,items:[changed],
  }).mockResolvedValueOnce({
    ...snapshot,draftId:freshId,version:2,items:[{...changed,quantity:4}],
  });
  jest.mocked(createPosApiClient).mockReturnValue({
    saveIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render([changed],jest.fn(),exhausted);
  try {
    expect(view.button('identity-draft-save').props.disabled).toBe(true);
    expect(view.button('identity-draft-save-as').props.disabled).toBe(false);
    expect(view.renderer.root.findByProps({testID:'identity-draft-revision-exhausted'}).props.children)
      .toContain('farklı kaydet');
    await act(async()=>{view.button('identity-draft-save').props.onPress();});
    expect(saveIdentityDraft).not.toHaveBeenCalled();
    await act(async()=>{view.button('identity-draft-save-as').props.onPress();});
    expect(saveIdentityDraft).toHaveBeenNthCalledWith(1,{
      accessToken:session.accessToken,merchantId,storeId,terminalId,lines:[changed],
    });
    expect(view.button('identity-draft-save').props.disabled).toBe(false);
    expect(view.renderer.root.findAllByProps({testID:'identity-draft-revision-exhausted'})).toHaveLength(0);
    const next = {...changed,quantity:4};
    view.update([next]);
    await act(async()=>{view.button('identity-draft-save').props.onPress();});
    expect(saveIdentityDraft).toHaveBeenNthCalledWith(2,{
      accessToken:session.accessToken,merchantId,storeId,terminalId,
      draftId:freshId,expectedVersion:1,lines:[next],
    });
    expect(view.onReplace).not.toHaveBeenCalled();
  } finally {act(()=>view.renderer.unmount());}
});


test.each(['success', 'timeout'] as const)(
  'a consumed save action cannot create another draft after %s',
  async outcome => {
    const saveIdentityDraft = jest.fn();
    if (outcome === 'success') saveIdentityDraft.mockResolvedValueOnce(snapshot);
    else saveIdentityDraft.mockRejectedValueOnce(new Error('timeout'));
    saveIdentityDraft.mockImplementation(async input => ({
      ...snapshot, version: input.expectedVersion ? input.expectedVersion + 1 : 1,
      items: input.lines,
    }));
    jest.mocked(createPosApiClient).mockReturnValue({
      saveIdentityDraft,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const view = render();
    try {
      const oldSave = view.button('identity-draft-save').props.onPress;
      const oldSeparate = view.button('identity-draft-save-as').props.onPress;
      await act(async () => {oldSave(); oldSeparate();});
      expect(saveIdentityDraft).toHaveBeenCalledTimes(1);
      await act(async () => {oldSave(); oldSeparate();});
      expect(saveIdentityDraft).toHaveBeenCalledTimes(1);
      expect(view.button('identity-draft-save').props.disabled).toBe(false);
      await act(async () => {view.button('identity-draft-save').props.onPress();});
      expect(saveIdentityDraft).toHaveBeenCalledTimes(2);
      expect(saveIdentityDraft.mock.calls[1][0]).toEqual({
        accessToken: session.accessToken, merchantId, storeId, terminalId, lines:[item],
        ...(outcome === 'success' ? {draftId, expectedVersion:1} : {}),
      });
    } finally {act(() => view.renderer.unmount());}
  },
);

test('retained disabled save callbacks cannot act after a request settles', async () => {
  let resolveSave!: (value: IdentityDraftSnapshot) => void;
  const saveIdentityDraft = jest.fn().mockImplementationOnce(
    () => new Promise<IdentityDraftSnapshot>(resolve => {resolveSave = resolve;}),
  ).mockResolvedValue({...snapshot, version:2});
  jest.mocked(createPosApiClient).mockReturnValue({
    saveIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render();
  try {
    act(() => {view.button('identity-draft-save').props.onPress();});
    const disabledSave = view.button('identity-draft-save');
    const disabledSeparate = view.button('identity-draft-save-as');
    expect(disabledSave.props.disabled).toBe(true);
    expect(disabledSeparate.props.disabled).toBe(true);
    const oldSave = disabledSave.props.onPress;
    const oldSeparate = disabledSeparate.props.onPress;
    await act(async () => {resolveSave(snapshot);});
    await act(async () => {oldSave(); oldSeparate();});
    expect(saveIdentityDraft).toHaveBeenCalledTimes(1);
    await act(async () => {view.button('identity-draft-save').props.onPress();});
    expect(saveIdentityDraft).toHaveBeenCalledTimes(2);
    expect(saveIdentityDraft.mock.calls[1][0]).toMatchObject({draftId,expectedVersion:1});
  } finally {act(() => view.renderer.unmount());}
});


test('save and recent restore cannot consume a mutated bearer before rerender', async () => {
  const saveIdentityDraft = jest.fn();
  const recentIdentityDraft = jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    saveIdentityDraft, recentIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render();
  const mutable = session as PosSessionSnapshot & {accessToken: string};
  const original = mutable.accessToken;
  try {
    const save = view.button('identity-draft-save').props.onPress;
    act(() => {view.button('identity-draft-restore').props.onPress();});
    const restore = view.button('identity-draft-restore').props.onPress;
    mutable.accessToken = 'replacement-before-render';
    await act(async () => {save(); restore();});
    expect(saveIdentityDraft).not.toHaveBeenCalled();
    expect(recentIdentityDraft).not.toHaveBeenCalled();
    expect(view.onReplace).not.toHaveBeenCalled();
  } finally {mutable.accessToken = original; act(() => view.renderer.unmount());}
});

test('an earlier save acknowledgement cannot acknowledge the replacement bearer', async () => {
  let finish!: (value:IdentityDraftSnapshot) => void;
  const pending = new Promise<IdentityDraftSnapshot>(resolve => {finish = resolve;});
  const saveIdentityDraft = jest.fn().mockReturnValue(pending);
  jest.mocked(createPosApiClient).mockReturnValue({
    saveIdentityDraft,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const view = render();
  const mutable = session as PosSessionSnapshot & {accessToken: string};
  const original = mutable.accessToken;
  try {
    act(() => {view.button('identity-draft-save').props.onPress();});
    mutable.accessToken = 'replacement-before-render';
    await act(async () => {finish(snapshot); await pending;});
    expect(saveIdentityDraft).toHaveBeenCalledTimes(1);
    expect(view.renderer.root.findAllByProps({testID:'identity-draft-version'})).toHaveLength(0);
    expect(view.onReplace).not.toHaveBeenCalled();
  } finally {mutable.accessToken = original; act(() => view.renderer.unmount());}
});
