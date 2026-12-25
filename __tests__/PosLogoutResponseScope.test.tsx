import React from 'react';
import {AppState} from 'react-native';

// These tests simulate a user typing in a foreground screen.
const originalState = AppState.currentState;
beforeEach(() => {AppState.currentState = 'active';});
afterEach(() => {AppState.currentState = originalState;});
import ReactTestRenderer, {act} from 'react-test-renderer';
import PosSessionPanel from '../src/features/session/PosSessionPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';
import type {
  PosSessionSnapshot, PosStoreSelection,
} from '../src/features/session/posSessionModel';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const A = 'https://a-pos.example.test';
const B = 'https://b-pos.example.test';
const userId = '2a4af67c-80f9-4d02-8d4d-2b8b4839e132';
const merchantId = '136be494-5b47-4fc4-a5ba-97604bb20eaf';
const storeId = '7f584824-d2a8-4e19-a4ef-0e28be6657e0';
const tokenA = 'UNIT_TEST_ONLY_A_TOKEN';
const tokenB = 'UNIT_TEST_ONLY_B_TOKEN';

function makeSession(token: string, displayName: string): PosSessionSnapshot {
  return {
    accessToken: token, accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    user: {id: userId, displayName},
    context: {userId, merchants: [{
      id: merchantId, name: 'Market', role: 'CASHIER',
      stores: [{id: storeId, code: '01', name: 'Mağaza'}],
    }]},
  };
}
const sessionA = makeSession(tokenA, 'Birinci Kasiyer');
const sessionB = makeSession(tokenB, 'Yeni Kasiyer');
const store: PosStoreSelection = {
  merchantId, storeId, merchantName: 'Market', storeName: 'Mağaza',
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return {promise, resolve, reject};
}

type PanelProps = React.ComponentProps<typeof PosSessionPanel>;

function setup(scheme: 'light' | 'dark' = 'light') {
  const onLocalLogout = jest.fn();
  const onAuthenticated = jest.fn();
  let props: PanelProps = {
    palette: getPosPalette(scheme), baseUrl: A,
    session: sessionA, selectedStore: store,
    hasUnpricedBasket: false,
    onLocalLogout, onAuthenticated, onSelect: jest.fn(),
  };
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<PosSessionPanel {...props}/>);});
  function update(changes: Partial<PanelProps>) {
    props = {...props, ...changes};
    act(() => {renderer.update(<PosSessionPanel {...props}/>);});
  }
  function button(id: string) {
    return renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onPress === 'function')!;
  }
  function logout() {
    act(() => {button('pos-logout-button').props.onPress();});
  }
  function json() {
    return JSON.stringify(renderer.toJSON());
  }
  return {renderer, update, button, logout, json, onLocalLogout, onAuthenticated};
}

beforeEach(() => {jest.mocked(createPosApiClient).mockReset();});
afterEach(() => {jest.restoreAllMocks();});

test.each(['light', 'dark'] as const)(
  '%s: old remote logout success cannot paint new cashier after local-first signout',
  async scheme => {
    const old = deferred<void>();
    const revoke = jest.fn().mockReturnValue(old.promise);
    jest.mocked(createPosApiClient).mockReturnValue({
      logout: revoke,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const h = setup(scheme);
    try {
      const retained = h.button('pos-logout-button').props.onPress;
      h.logout();
      act(() => {retained();}); // double native press still single-flight
      expect(h.onLocalLogout).toHaveBeenCalledTimes(1);
      expect(revoke).toHaveBeenCalledTimes(1);
      expect(revoke).toHaveBeenCalledWith(tokenA);
      h.update({session: null, selectedStore: null});
      h.update({session: sessionB, selectedStore: store});
      expect(h.json()).toContain('Yeni Kasiyer');
      await act(async () => {old.resolve();});
      expect(h.json()).toContain('Yeni Kasiyer');
      expect(h.json()).not.toContain('Sunucu oturumu da iptal edildi');
      expect(h.json()).not.toContain(tokenA);
    } finally {act(() => h.renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: old failed revoke cannot overwrite newer cashier while their remote revoke is pending',
  async scheme => {
    const old = deferred<void>();
    const next = deferred<void>();
    const logoutA = jest.fn().mockReturnValue(old.promise);
    const logoutB = jest.fn().mockReturnValue(next.promise);
    jest.mocked(createPosApiClient).mockImplementation(({baseUrl}) => {
      const client = {logout: baseUrl === A ? logoutA : logoutB};
      return client as unknown as ReturnType<typeof createPosApiClient>;
    });
    const h = setup(scheme);
    try {
      h.logout();
      expect(logoutA).toHaveBeenCalledWith(tokenA);
      h.update({session: null, selectedStore: null});
      h.update({baseUrl: B, session: sessionB, selectedStore: store});
      // A pending HTTP revoke must not block the replacement cashier's exit.
      h.logout();
      expect(h.onLocalLogout).toHaveBeenCalledTimes(2);
      expect(logoutB).toHaveBeenCalledTimes(1);
      expect(logoutB).toHaveBeenCalledWith(tokenB);
      // Test the retained native handler before the parent clears its prop.
      const duplicate = h.button('pos-logout-button').props.onPress;
      await act(async () => {old.reject(new Error('PRIVATE_OLD_HTTP_ERROR'));});
      act(() => {duplicate();});
      expect(logoutB).toHaveBeenCalledTimes(1);
      expect(h.onLocalLogout).toHaveBeenCalledTimes(2);
      expect(h.json()).not.toContain('sunucudaki iptal doğrulanamadı');
      expect(h.json()).not.toContain('PRIVATE_OLD_HTTP_ERROR');
      await act(async () => {next.resolve();});
      expect(h.json()).toContain('Sunucu oturumu da iptal edildi');
      expect(h.json()).not.toContain(tokenA);
      expect(h.json()).not.toContain(tokenB);
    } finally {act(() => h.renderer.unmount());}
  },
);

test('old remote success is ignored after origin A-B-A during the local logout screen', async () => {
  const old = deferred<void>();
  const logout = jest.fn().mockReturnValue(old.promise);
  jest.mocked(createPosApiClient).mockReturnValue({
    logout,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const h = setup();
  try {
    h.logout();
    h.update({session: null, selectedStore: null});
    h.update({baseUrl: B});
    h.update({baseUrl: A});
    await act(async () => {old.resolve();});
    expect(logout).toHaveBeenCalledTimes(1);
    expect(h.json()).not.toContain('Sunucu oturumu da iptal edildi');
  } finally {act(() => h.renderer.unmount());}
});

test('old remote logout error cannot overwrite a new password login still pending', async () => {
  const old = deferred<void>();
  const login = deferred<{
    accessToken: string; accessTokenExpiresAt: string;
    user: {id: string; displayName: string};
  }>();
  const logout = jest.fn().mockReturnValue(old.promise);
  const passwordLogin = jest.fn().mockReturnValue(login.promise);
  const context = jest.fn().mockResolvedValue(sessionB.context);
  jest.mocked(createPosApiClient).mockReturnValue({
    logout, passwordLogin, context,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const h = setup();
  try {
    h.logout();
    h.update({session: null, selectedStore: null});
    act(() => {
      h.renderer.root.findAllByProps({testID: 'pos-login-email'})
        .find(node => typeof node.props.onChangeText === 'function')!
        .props.onChangeText('new@example.test');
    });
    act(() => {
      h.renderer.root.findAllByProps({testID: 'pos-login-password'})
        .find(node => typeof node.props.onChangeText === 'function')!
        .props.onChangeText('new-secret');
    });
    act(() => {h.button('pos-login-submit').props.onPress();});
    expect(passwordLogin).toHaveBeenCalledTimes(1);
    await act(async () => {old.reject(new Error('OLD_REMOTE_TOKEN_SECRET'));});
    expect(h.json()).toContain('Oturum doğrulanıyor');
    expect(h.json()).not.toContain('sunucudaki iptal doğrulanamadı');
    expect(h.json()).not.toContain('OLD_REMOTE_TOKEN_SECRET');
    await act(async () => {login.resolve({
      accessToken: tokenB, accessTokenExpiresAt: sessionB.accessTokenExpiresAt,
      user: sessionB.user,
    });});
    expect(context).toHaveBeenCalledWith(tokenB);
    expect(h.onAuthenticated).toHaveBeenCalledTimes(1);
    expect(h.onAuthenticated.mock.calls[0][0].accessToken).toBe(tokenB);
  } finally {act(() => h.renderer.unmount());}
});

test('unmounted component does not receive an old remote logout result', async () => {
  const old = deferred<void>();
  const logout = jest.fn().mockReturnValue(old.promise);
  jest.mocked(createPosApiClient).mockReturnValue({
    logout,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const h = setup();
  h.logout();
  act(() => {h.renderer.unmount();});
  await act(async () => {old.reject(new Error('SECRET_REMOTE_ERROR'));});
  expect(h.onLocalLogout).toHaveBeenCalledTimes(1);
  expect(logout).toHaveBeenCalledTimes(1);
});
