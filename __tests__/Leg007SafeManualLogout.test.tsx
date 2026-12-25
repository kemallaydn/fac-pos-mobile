import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import PosSessionPanel from '../src/features/session/PosSessionPanel';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import type {
  PosSessionSnapshot, PosStoreSelection,
} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const userId = '2a4af67c-80f9-4d02-8d4d-2b8b4839e132';
const merchantId = '136be494-5b47-4fc4-a5ba-97604bb20eaf';
const storeId = '7f584824-d2a8-4e19-a4ef-0e28be6657e0';
const token = 'UNIT_TEST_ONLY_ACCESS_TOKEN';
const session: PosSessionSnapshot = {
  accessToken: token,
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Kasiyer'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Storefront', role: 'CASHIER',
    stores: [{id: storeId, code: '01', name: 'Market'}],
  }]},
};
const selectedStore: PosStoreSelection = {
  merchantId, storeId, merchantName: 'Untrusted local title', storeName: 'Untrusted',
};

function setup({
  hasBasket = false,
  rejectRemote = false,
  color = 'light',
}: Readonly<{
  hasBasket?: boolean;
  rejectRemote?: boolean;
  color?: 'light' | 'dark';
}> = {}) {
  const logout = jest.fn().mockImplementation(() =>
    rejectRemote ? Promise.reject(new Error('network gone')) : Promise.resolve(),
  );
  jest.mocked(createPosApiClient).mockReturnValue({
    logout,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const onLocalLogout = jest.fn();
  const props = {
    palette: getPosPalette(color),
    baseUrl: 'https://pos.example.test',
    session,
    selectedStore,
    hasUnpricedBasket: hasBasket,
    onAuthenticated: jest.fn(),
    onLocalLogout,
    onSelect: jest.fn(),
  };
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<PosSessionPanel {...props} />);});
  const button = (id: string) => renderer.root.findAllByProps({testID: id})
    .find(node => typeof node.props.onPress === 'function');
  const tap = (id: string) => {
    const pressable = button(id);
    expect(pressable).toBeDefined();
    act(() => pressable!.props.onPress());
  };
  return {renderer, onLocalLogout, logout, button, tap, props};
}

test('without a local identity basket the original immediate logout path remains', async () => {
  const a = setup();
  try {
    expect(a.button('logout-basket-confirm')).toBeUndefined();
    a.tap('pos-logout-button');
    expect(a.onLocalLogout).toHaveBeenCalledTimes(1);
    await act(async () => {await Promise.resolve();});
    expect(a.logout).toHaveBeenCalledTimes(1);
    expect(a.logout).toHaveBeenCalledWith(token);
    expect(a.button('logout-basket-confirm')).toBeUndefined();
  } finally {
    act(() => a.renderer.unmount());
  }
});

test.each(['light', 'dark'] as const)(
  '%s: manual logout with unpriced local basket asks and cancellation never logs out',
  color => {
    const a = setup({hasBasket: true, color});
    try {
      a.tap('pos-logout-button');
      expect(a.onLocalLogout).not.toHaveBeenCalled();
      expect(a.logout).not.toHaveBeenCalled();
      const warning = a.renderer.root.findAllByProps({
        testID: 'logout-basket-confirmation',
      });
      // RN test renderer exposes both the functional wrapper and host View
      // for a testID. Verify rendered accessibility, not a fragile count.
      expect(warning.length).toBeGreaterThan(0);
      expect(warning.some(node =>
        node.props.accessibilityLiveRegion === 'polite')).toBe(true);
      expect(JSON.stringify(a.renderer.toJSON())).toContain('Kaydedilmemiş barkod sepeti');
      expect(JSON.stringify(a.renderer.toJSON())).toContain('HOLD');
      expect(JSON.stringify(a.renderer.toJSON())).not.toContain(token);
      for (const id of ['logout-basket-cancel', 'logout-basket-confirm']) {
        const action = a.button(id)!;
        expect(action.props.accessibilityRole).toBe('button');
        expect(action.props.style[0].minHeight).toBe(layoutTokens.minTouchTarget);
      }
      a.tap('logout-basket-cancel');
      expect(a.button('logout-basket-confirm')).toBeUndefined();
      expect(a.onLocalLogout).not.toHaveBeenCalled();
      expect(a.logout).not.toHaveBeenCalled();
    } finally {
      act(() => a.renderer.unmount());
    }
  },
);

test('confirm discards local session first and then revokes server session only once', async () => {
  const a = setup({hasBasket: true});
  try {
    a.tap('pos-logout-button');
    const confirm = a.button('logout-basket-confirm')!;
    act(() => {
      confirm.props.onPress();
      // Prevent duplicated native press events from revoking twice.
      confirm.props.onPress();
    });
    expect(a.onLocalLogout).toHaveBeenCalledTimes(1);
    expect(a.logout).toHaveBeenCalledTimes(1);
    expect(a.logout).toHaveBeenCalledWith(token);
    expect(a.button('logout-basket-confirm')).toBeUndefined();
    await act(async () => {await Promise.resolve();});
  } finally {
    act(() => a.renderer.unmount());
  }
});

test('if remote logout cannot be proven, local logout still occurs and warning remains', async () => {
  const a = setup({hasBasket: true, rejectRemote: true});
  try {
    a.tap('pos-logout-button');
    a.tap('logout-basket-confirm');
    expect(a.onLocalLogout).toHaveBeenCalledTimes(1);
    await act(async () => {await Promise.resolve();});
    expect(a.logout).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(a.renderer.toJSON())).toContain('sunucudaki iptal doğrulanamadı');
    expect(JSON.stringify(a.renderer.toJSON())).not.toContain(token);
  } finally {
    act(() => a.renderer.unmount());
  }
});

test('session change and basket reset remove obsolete confirmation without a network request', () => {
  const a = setup({hasBasket: true});
  try {
    a.tap('pos-logout-button');
    expect(a.button('logout-basket-confirm')).toBeDefined();
    act(() => {
      a.renderer.update(
        <PosSessionPanel {...a.props} hasUnpricedBasket={false} />,
      );
    });
    expect(a.button('logout-basket-confirm')).toBeUndefined();
    expect(a.logout).not.toHaveBeenCalled();
    expect(a.onLocalLogout).not.toHaveBeenCalled();

    act(() => {
      a.renderer.update(
        <PosSessionPanel {...a.props} hasUnpricedBasket={true} session={null} />,
      );
    });
    expect(a.renderer.root.findAllByProps({testID: 'pos-session-login'}).length)
      .toBeGreaterThan(0);
    expect(a.button('pos-logout-button')).toBeUndefined();
    expect(a.logout).not.toHaveBeenCalled();
  } finally {
    act(() => a.renderer.unmount());
  }
});


test.each(['light', 'dark'] as const)(
  '%s: old logout confirmation/cancel cannot act on a reopened dialog',
  async color => {
    const a = setup({hasBasket: true, color});
    try {
      a.tap('pos-logout-button');
      const staleConfirm = a.button('logout-basket-confirm')!.props.onPress;
      const staleCancel = a.button('logout-basket-cancel')!.props.onPress;
      a.tap('logout-basket-cancel');
      a.tap('pos-logout-button');
      act(() => {staleConfirm(); staleCancel();});
      expect(a.onLocalLogout).not.toHaveBeenCalled();
      expect(a.logout).not.toHaveBeenCalled();
      expect(a.button('logout-basket-confirm')).toBeDefined();

      const activeConfirm = a.button('logout-basket-confirm')!.props.onPress;
      act(() => {activeConfirm(); activeConfirm();});
      expect(a.onLocalLogout).toHaveBeenCalledTimes(1);
      expect(a.logout).toHaveBeenCalledTimes(1);
      await act(async () => {await Promise.resolve();});
    } finally {act(() => a.renderer.unmount());}
  },
);

test('obsolete logout callback after session or store replacement is ignored', () => {
  const a = setup({hasBasket: true});
  try {
    a.tap('pos-logout-button');
    const stale = a.button('logout-basket-confirm')!.props.onPress;
    act(() => {a.renderer.update(
      <PosSessionPanel {...a.props} session={{...session}}/>,
    );});
    act(() => {stale();});
    expect(a.onLocalLogout).not.toHaveBeenCalled();
    expect(a.logout).not.toHaveBeenCalled();

    a.tap('pos-logout-button');
    const previous = a.button('logout-basket-confirm')!.props.onPress;
    act(() => {a.renderer.update(
      <PosSessionPanel {...a.props}
        selectedStore={{...selectedStore, storeId: 'another-store'}}/>,
    );});
    act(() => {previous();});
    expect(a.onLocalLogout).not.toHaveBeenCalled();
    expect(a.logout).not.toHaveBeenCalled();
  } finally {act(() => a.renderer.unmount());}
});


test.each(['light', 'dark'] as const)(
  '%s: old direct logout button cannot sign out a replacement session',
  async color => {
    const a = setup({color});
    try {
      const oldPress = a.button('pos-logout-button')!.props.onPress;
      const nextSession = {...session, accessToken: 'ANOTHER_TEST_ONLY_TOKEN'};
      act(() => {a.renderer.update(<PosSessionPanel {...a.props} session={nextSession}/>);});
      act(() => {oldPress();});
      expect(a.onLocalLogout).not.toHaveBeenCalled();
      expect(a.logout).not.toHaveBeenCalled();

      a.tap('pos-logout-button');
      expect(a.onLocalLogout).toHaveBeenCalledTimes(1);
      expect(a.logout).toHaveBeenCalledWith('ANOTHER_TEST_ONLY_TOKEN');
      await act(async () => {await Promise.resolve();});
    } finally {act(() => a.renderer.unmount());}
  },
);

test('old direct logout button cannot cross store or origin change', async () => {
  const a = setup();
  try {
    const staleStorePress = a.button('pos-logout-button')!.props.onPress;
    act(() => {a.renderer.update(
      <PosSessionPanel {...a.props}
        selectedStore={{...selectedStore, storeId: 'second-store'}}/>,
    );});
    act(() => {staleStorePress();});
    expect(a.onLocalLogout).not.toHaveBeenCalled();
    expect(a.logout).not.toHaveBeenCalled();

    const staleOriginPress = a.button('pos-logout-button')!.props.onPress;
    act(() => {a.renderer.update(
      <PosSessionPanel {...a.props}
        selectedStore={{...selectedStore, storeId: 'second-store'}}
        baseUrl="https://other-pos.example.test"/>,
    );});
    act(() => {staleOriginPress();});
    expect(a.onLocalLogout).not.toHaveBeenCalled();
    expect(a.logout).not.toHaveBeenCalled();
    await act(async () => {await Promise.resolve();});
  } finally {act(() => a.renderer.unmount());}
});


test.each(['light','dark'] as const)(
  '%s stale empty-basket logout cannot bypass current nonempty warning', async color => {
    const a = setup({color});
    try {
      const stale = a.button('pos-logout-button')!.props.onPress;
      act(() => {a.renderer.update(<PosSessionPanel {...a.props} hasUnpricedBasket/>);});
      await act(async () => {stale();});
      expect(a.onLocalLogout).not.toHaveBeenCalled();
      expect(a.logout).not.toHaveBeenCalled();
      a.tap('pos-logout-button');
      expect(a.onLocalLogout).not.toHaveBeenCalled();
      a.tap('logout-basket-confirm');
      await act(async () => {await Promise.resolve();});
      expect(a.onLocalLogout).toHaveBeenCalledTimes(1);
      expect(a.logout).toHaveBeenCalledTimes(1);
    } finally {act(() => a.renderer.unmount());}
  },
);

test('local logout cannot substitute the bearer used for remote revocation', async () => {
  const a = setup();
  const mutable = session as PosSessionSnapshot & {accessToken:string};
  a.onLocalLogout.mockImplementation(() => {mutable.accessToken = 'new-bearer-after-local-disposal';});
  try {
    a.tap('pos-logout-button');
    await act(async () => {await Promise.resolve();});
    expect(a.logout).toHaveBeenCalledWith(token);
    expect(a.logout).not.toHaveBeenCalledWith('new-bearer-after-local-disposal');
  } finally {mutable.accessToken=token; act(() => a.renderer.unmount());}
});
