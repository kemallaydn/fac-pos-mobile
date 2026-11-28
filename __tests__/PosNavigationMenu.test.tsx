import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import PosNavigationMenu from '../src/app/navigation/PosNavigationMenu';
import {NAV_ITEMS} from '../src/app/navigation/posNavigation';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';

test.each([
  {tablet: false, scheme: 'light' as const},
  {tablet: true, scheme: 'dark' as const},
])('navigation keeps four accessible tabs and 56dp targets (tablet=$tablet)', ({
  tablet, scheme,
}) => {
  const onSelectRoute = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <PosNavigationMenu
        route="home"
        tablet={tablet}
        palette={getPosPalette(scheme)}
        onSelectRoute={onSelectRoute}
      />,
    );
  });

  // The renderer may expose both the composite and native View instance.
  const navigationLandmark = renderer.root
    .findAllByProps({accessibilityLabel: 'Ana gezinme'})
    .find(node => node.props.style !== undefined);
  expect(navigationLandmark).toBeDefined();
  for (const item of NAV_ITEMS) {
    const tab = renderer.root.findByProps({testID: 'nav-' + item.id});
    expect(tab.props.accessibilityRole).toBe('tab');
    expect(tab.props.accessibilityLabel).toBe(item.title);
    expect(tab.props.accessibilityHint).toBe(item.hint);
    expect(tab.props.accessibilityState)
      .toEqual({selected: item.id === 'home'});
    expect(tab.props.style[0].minHeight).toBe(layoutTokens.minTouchTarget);
  }
  expect(layoutTokens.minTouchTarget).toBeGreaterThanOrEqual(56);
  const hintText = renderer.root.findAllByType(Text)
    .filter(node => node.props.children === NAV_ITEMS[1].hint);
  expect(hintText).toHaveLength(tablet ? 1 : 0);

  act(() => renderer.root.findByProps({testID: 'nav-operations'}).props.onPress());
  expect(onSelectRoute).toHaveBeenCalledTimes(1);
  expect(onSelectRoute).toHaveBeenCalledWith('operations');

  act(() => {
    renderer.update(
      <PosNavigationMenu
        route="operations"
        tablet={tablet}
        palette={getPosPalette(scheme)}
        onSelectRoute={onSelectRoute}
      />,
    );
  });
  expect(renderer.root.findByProps({testID: 'nav-home'})
    .props.accessibilityState).toEqual({selected: false});
  expect(renderer.root.findByProps({testID: 'nav-operations'})
    .props.accessibilityState).toEqual({selected: true});
  act(() => renderer.unmount());
});
