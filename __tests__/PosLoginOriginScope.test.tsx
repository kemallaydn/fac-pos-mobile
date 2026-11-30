import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import PosSessionPanel from '../src/features/session/PosSessionPanel';
import {getPosPalette} from '../src/design-system/posTheme';
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient';

jest.mock('../src/infrastructure/http/PosApiClient', () => ({
  ...jest.requireActual('../src/infrastructure/http/PosApiClient'),
  createPosApiClient: jest.fn(),
}));

const A = 'https://a-pos.example.test';
const B = 'https://b-pos.example.test';
const userId = '428a38f5-facb-4a48-8036-645eabf78ba1';

function credentials(token: string) {
  return {
    accessToken: token,
    accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    user: {id: userId, displayName: 'Operator'},
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return {promise, resolve, reject};
}

const context = {userId, merchants: []};

function harness(color: 'light' | 'dark' = 'light') {
  const authenticated = jest.fn();
  const render = (baseUrl: string, session: null = null) =>
    <PosSessionPanel palette={getPosPalette(color)} baseUrl={baseUrl}
      session={session} selectedStore={null} hasUnpricedBasket={false}
      onAuthenticated={authenticated} onSelect={jest.fn()}
      onLocalLogout={jest.fn()}/>;
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(render(A));});
  function input(id: string) {
    return renderer.root.findAllByProps({testID: id})
      .find(node => typeof node.props.onChangeText === 'function')!;
  }
  function submit() {
    return renderer.root.findAllByProps({testID: 'pos-login-submit'})
      .find(node => typeof node.props.onPress === 'function')!;
  }
  function type(email = 'operator@example.test', password = 'correct-pass') {
    act(() => {input('pos-login-email').props.onChangeText(email);});
    act(() => {input('pos-login-password').props.onChangeText(password);});
  }
  return {renderer, authenticated, render, input, submit, type};
}

beforeEach(() => {jest.mocked(createPosApiClient).mockReset();});
afterEach(() => {jest.restoreAllMocks();});

test.each(['light', 'dark'] as const)(
  '%s: a password-login result from old origin cannot open new scope and is revoked on original API',
  async color => {
    const oldLogin = deferred<ReturnType<typeof credentials>>();
    const logoutA = jest.fn().mockResolvedValue(undefined);
    const contextA = jest.fn().mockResolvedValue(context);
    const loginA = jest.fn().mockReturnValue(oldLogin.promise);
    const logoutB = jest.fn().mockResolvedValue(undefined);
    const loginB = jest.fn().mockResolvedValue(credentials('NEW_B_TOKEN'));
    const contextB = jest.fn().mockResolvedValue(context);
    jest.mocked(createPosApiClient).mockImplementation(({baseUrl}) => {
      const client = baseUrl === A
        ? {passwordLogin: loginA, context: contextA, logout: logoutA}
        : {passwordLogin: loginB, context: contextB, logout: logoutB};
      return client as unknown as ReturnType<typeof createPosApiClient>;
    });
    const h = harness(color);
    try {
      h.type();
      const oldSubmit = h.submit().props.onPress;
      act(() => {oldSubmit(); oldSubmit();});
      expect(loginA).toHaveBeenCalledTimes(1);
      act(() => {h.renderer.update(h.render(B));});
      expect(h.submit().props.disabled).toBe(true); // password discarded
      h.type();
      await act(async () => {oldSubmit();});
      expect(loginA).toHaveBeenCalledTimes(1);
      await act(async () => {oldLogin.resolve(credentials('OLD_A_TOKEN'));});
      expect(contextA).not.toHaveBeenCalled();
      expect(logoutA).toHaveBeenCalledWith('OLD_A_TOKEN');
      expect(logoutB).not.toHaveBeenCalled();
      expect(h.authenticated).not.toHaveBeenCalled();
      await act(async () => {h.submit().props.onPress();});
      expect(loginB).toHaveBeenCalledTimes(1);
      expect(contextB).toHaveBeenCalledWith('NEW_B_TOKEN');
      expect(h.authenticated).toHaveBeenCalledTimes(1);
      expect(h.authenticated.mock.calls[0][0].accessToken).toBe('NEW_B_TOKEN');
    } finally {act(() => h.renderer.unmount());}
  },
);

test.each(['light', 'dark'] as const)(
  '%s: old context completion cannot authenticate after A-B-A returns to same origin text',
  async color => {
    const firstContext = deferred<typeof context>();
    const logout = jest.fn().mockResolvedValue(undefined);
    const login = jest.fn()
      .mockResolvedValueOnce(credentials('OLD_A_TOKEN'))
      .mockResolvedValueOnce(credentials('NEW_A_TOKEN'));
    const readContext = jest.fn()
      .mockReturnValueOnce(firstContext.promise)
      .mockResolvedValue(context);
    jest.mocked(createPosApiClient).mockReturnValue({
      passwordLogin: login, context: readContext, logout,
    } as unknown as ReturnType<typeof createPosApiClient>);
    const h = harness(color);
    try {
      h.type();
      const stalePress = h.submit().props.onPress;
      await act(async () => {stalePress(); await Promise.resolve();});
      expect(readContext).toHaveBeenCalledTimes(1);
      act(() => {h.renderer.update(h.render(B));});
      act(() => {h.renderer.update(h.render(A));});
      h.type();
      await act(async () => {stalePress();});
      expect(login).toHaveBeenCalledTimes(1);
      await act(async () => {h.submit().props.onPress();});
      expect(h.authenticated).toHaveBeenCalledTimes(1);
      expect(h.authenticated.mock.calls[0][0].accessToken).toBe('NEW_A_TOKEN');
      await act(async () => {firstContext.resolve(context);});
      expect(h.authenticated).toHaveBeenCalledTimes(1);
      expect(logout).toHaveBeenCalledWith('OLD_A_TOKEN');
      expect(logout).not.toHaveBeenCalledWith('NEW_A_TOKEN');
    } finally {act(() => h.renderer.unmount());}
  },
);

test('stale login failure does not reset the newer origin in-flight state or display its error', async () => {
  const oldLogin = deferred<ReturnType<typeof credentials>>();
  const newLogin = deferred<ReturnType<typeof credentials>>();
  const loginA = jest.fn().mockReturnValue(oldLogin.promise);
  const loginB = jest.fn().mockReturnValue(newLogin.promise);
  const contextB = jest.fn().mockResolvedValue(context);
  jest.mocked(createPosApiClient).mockImplementation(({baseUrl}) => {
    const client = baseUrl === A
      ? {passwordLogin: loginA, context: jest.fn(), logout: jest.fn()}
      : {passwordLogin: loginB, context: contextB, logout: jest.fn()};
    return client as unknown as ReturnType<typeof createPosApiClient>;
  });
  const h = harness();
  try {
    h.type();
    act(() => {h.submit().props.onPress();});
    act(() => {h.renderer.update(h.render(B));});
    h.type();
    act(() => {h.submit().props.onPress();});
    expect(loginB).toHaveBeenCalledTimes(1);
    await act(async () => {oldLogin.reject(new Error('OLD_SECRET_ORIGIN_FAILURE'));});
    expect(h.submit().props.disabled).toBe(true);
    expect(JSON.stringify(h.renderer.toJSON())).not.toContain('OLD_SECRET_ORIGIN_FAILURE');
    await act(async () => {newLogin.resolve(credentials('NEW_B_TOKEN'));});
    expect(h.authenticated).toHaveBeenCalledTimes(1);
    expect(h.authenticated.mock.calls[0][0].accessToken).toBe('NEW_B_TOKEN');
  } finally {act(() => h.renderer.unmount());}
});

test('retained submit does not reuse earlier password after user edits it in the same origin', async () => {
  const login = jest.fn().mockResolvedValue(credentials('NEW_A_TOKEN'));
  jest.mocked(createPosApiClient).mockReturnValue({
    passwordLogin: login, context: jest.fn().mockResolvedValue(context),
    logout: jest.fn(),
  } as unknown as ReturnType<typeof createPosApiClient>);
  const h = harness();
  try {
    h.type('operator@example.test', 'OLD_SECRET');
    const stalePress = h.submit().props.onPress;
    act(() => {h.input('pos-login-password').props.onChangeText('NEW_SECRET');});
    await act(async () => {stalePress();});
    expect(login).not.toHaveBeenCalled();
    await act(async () => {h.submit().props.onPress();});
    expect(login).toHaveBeenCalledTimes(1);
    expect(login).toHaveBeenCalledWith('operator@example.test', 'NEW_SECRET');
    expect(h.authenticated).toHaveBeenCalledTimes(1);
  } finally {act(() => h.renderer.unmount());}
});

test('old password response after unmount is never admitted and its issued JWT is revoked', async () => {
  const oldLogin = deferred<ReturnType<typeof credentials>>();
  const logout = jest.fn().mockResolvedValue(undefined);
  const contextApi = jest.fn();
  jest.mocked(createPosApiClient).mockReturnValue({
    passwordLogin: jest.fn().mockReturnValue(oldLogin.promise),
    context: contextApi, logout,
  } as unknown as ReturnType<typeof createPosApiClient>);
  const h = harness();
  h.type();
  act(() => {h.submit().props.onPress();});
  act(() => {h.renderer.unmount();});
  await act(async () => {oldLogin.resolve(credentials('OLD_A_TOKEN'));});
  expect(h.authenticated).not.toHaveBeenCalled();
  expect(contextApi).not.toHaveBeenCalled();
  expect(logout).toHaveBeenCalledWith('OLD_A_TOKEN');
});
