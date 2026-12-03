import React from 'react';
import {View} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {useTerminalScopeIdentity, type TerminalViewScope} from '../src/features/terminal/useTerminalScopeIdentity';
import {useTerminalScopedNotice} from '../src/features/terminal/useTerminalScopedNotice';

let notice!: ReturnType<typeof useTerminalScopedNotice>;
function Probe({url, session}: {url: string; session: TerminalViewScope['session']}) {
  const {scope, isCurrent} = useTerminalScopeIdentity({
    baseUrl: url, session, merchantId: 'merchant', storeId: 'store',
  });
  notice = useTerminalScopedNotice(scope, isCurrent);
  return <View testID="notice-probe" />;
}
const a = {accessToken: 'A'} as NonNullable<TerminalViewScope['session']>;
const b = {accessToken: 'B'} as NonNullable<TerminalViewScope['session']>;

test('old origin notices and retained handlers stay revoked after A-B-A and logout', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {renderer = ReactTestRenderer.create(<Probe url="https://a.example.test" session={a} />);});
  try {
    const oldA = notice.setNotice;
    act(() => {oldA('A error');});
    expect(notice.notice).toBe('A error');
    act(() => {renderer.update(<Probe url="https://b.example.test" session={b} />);});
    expect(notice.notice).toBe('');
    act(() => {oldA('late A');});
    expect(notice.notice).toBe('');
    const oldB = notice.setNotice;
    act(() => {oldB('B error');});
    expect(notice.notice).toBe('B error');
    act(() => {renderer.update(<Probe url="https://a.example.test" session={a} />);});
    expect(notice.notice).toBe('');
    act(() => {oldA('stale A'); oldB('stale B');});
    expect(notice.notice).toBe('');
    act(() => {notice.setNotice('fresh A');});
    expect(notice.notice).toBe('fresh A');
    act(() => {renderer.update(<Probe url="https://a.example.test" session={null} />);});
    expect(notice.notice).toBe('');
    act(() => {oldA('after logout');});
    expect(notice.notice).toBe('');
  } finally {act(() => {renderer.unmount();});}
});
