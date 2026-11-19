import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {AppState, type AppStateStatus} from 'react-native';
import {usePosSessionExpiry} from '../src/features/session/usePosSessionExpiry';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

const start = Date.parse('2026-11-19T10:00:00Z');
const userId = 'd05a5ddd-7aa0-44e8-9c84-e28e28c2e470';

function session(expiresAfterMs: number): PosSessionSnapshot {
  return {
    accessToken: 'in-memory-jwt',
    accessTokenExpiresAt: new Date(start + expiresAfterMs).toISOString(),
    user: {id: userId, displayName: 'Kasiyer'},
    context: {userId, merchants: []},
  };
}
function Probe({
  value, onExpired,
}: {
  value: PosSessionSnapshot | null;
  onExpired: (value: PosSessionSnapshot) => void;
}) {
  usePosSessionExpiry(value, onExpired);
  return null;
}

let activeListener: ((state: AppStateStatus) => void) | undefined;
const unsubscribed = jest.fn();

beforeEach(() => {
  jest.useFakeTimers({now: start});
  activeListener = undefined;
  unsubscribed.mockClear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((event, handler) => {
    if (event === 'change') activeListener = handler as (state: AppStateStatus) => void;
    return {remove: unsubscribed};
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('clears session at exact JWT expiry deadline without waiting for a screen re-render', () => {
  const expired = jest.fn();
  const value = session(1500);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<Probe value={value} onExpired={expired} />);});
  act(() => {jest.advanceTimersByTime(1499);});
  expect(expired).not.toHaveBeenCalled();
  act(() => {jest.advanceTimersByTime(1);});
  expect(expired).toHaveBeenCalledTimes(1);
  expect(expired).toHaveBeenCalledWith(value);
  act(() => {renderer.unmount();});
  expect(unsubscribed).toHaveBeenCalledTimes(1);
});

test('foreground wake rechecks expiry after JS timers were suspended in background', () => {
  const expired = jest.fn();
  const value = session(5000);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<Probe value={value} onExpired={expired} />);});
  expect(activeListener).toBeDefined();
  act(() => {
    jest.setSystemTime(start + 7000); // simulate native background timer suspension
    activeListener?.('active');
  });
  expect(expired).toHaveBeenCalledTimes(1);
  expect(expired).toHaveBeenCalledWith(value);
  act(() => {renderer.unmount();});
});

test('changing sessions cancels old deadline and never expires a newer login', () => {
  const expired = jest.fn();
  const oldSession = session(1000);
  const newerSession = session(4000);
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <Probe value={oldSession} onExpired={expired} />,
    );
  });
  act(() => {
    renderer.update(<Probe value={newerSession} onExpired={expired} />);
  });
  act(() => {jest.advanceTimersByTime(1000);});
  expect(expired).not.toHaveBeenCalled();
  act(() => {jest.advanceTimersByTime(3000);});
  expect(expired).toHaveBeenCalledTimes(1);
  expect(expired).toHaveBeenCalledWith(newerSession);
  act(() => {renderer.unmount();});
});

test('null session never installs a timer or background observer', () => {
  const expired = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<Probe value={null} onExpired={expired} />);});
  expect(activeListener).toBeUndefined();
  act(() => {jest.advanceTimersByTime(60 * 60 * 1000);});
  expect(expired).not.toHaveBeenCalled();
  act(() => {renderer.unmount();});
});
