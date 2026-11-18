import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import App from '../App';

jest.mock('react-native-safe-area-context', () => {
  const ReactLib = require('react');
  const Native = require('react-native');
  return {
    SafeAreaProvider: ({children}: {children: React.ReactNode}) =>
      ReactLib.createElement(Native.View, null, children),
    SafeAreaView: ({children}: {children: React.ReactNode}) =>
      ReactLib.createElement(Native.View, null, children),
  };
});

test('renders a non-financial POS shell with local phone navigation', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });
  expect(renderer.root.findAllByProps({testID: 'screen-home'})).toHaveLength(1);
  expect(renderer.root.findAllByProps({testID: 'nav-operations'})).toHaveLength(1);
  act(() => {
    renderer.root.findByProps({testID: 'nav-operations'}).props.onPress();
  });
  expect(renderer.root.findAllByProps({testID: 'screen-operations'})).toHaveLength(1);
  act(() => {
    renderer.root.findByProps({testID: 'nav-settings'}).props.onPress();
  });
  expect(renderer.root.findAllByProps({testID: 'screen-settings'})).toHaveLength(1);
  act(() => renderer.unmount());
});
