import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import PosNavigationMenu from '../src/app/navigation/PosNavigationMenu';
import {NAV_ITEMS} from '../src/app/navigation/posNavigation';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';

const scales = [
  {fontScale: 1, wrapped: false},
  {fontScale: 1.59, wrapped: false},
  {fontScale: 1.6, wrapped: true},
  {fontScale: 2, wrapped: true},
  {fontScale: Number.NaN, wrapped: false},
] as const;

test.each(['light', 'dark'] as const)(
  'handheld navigation wraps at large font scales in %s without clipping or shrinking tabs',
  color => {
    const palette = getPosPalette(color);
    for (const {fontScale, wrapped} of scales) {
      const onSelectRoute = jest.fn();
      let renderer!: ReactTestRenderer.ReactTestRenderer;
      act(() => {
        renderer = ReactTestRenderer.create(
          <PosNavigationMenu
            route="operations"
            tablet={false}
            fontScale={fontScale}
            palette={palette}
            onSelectRoute={onSelectRoute}
          />,
        );
      });

      const landmark = renderer.root
        .findAllByProps({accessibilityLabel: 'Ana gezinme'})
        .find(node => node.props.style !== undefined);
      expect(landmark).toBeDefined();
      expect(landmark!.props.style.flexDirection).toBe('row');
      expect(landmark!.props.style.flexWrap).toBe(wrapped ? 'wrap' : 'nowrap');
      expect(landmark!.props.style.backgroundColor).toBe(palette.surface);

      for (const item of NAV_ITEMS) {
        const tab = renderer.root.findByProps({testID: 'nav-' + item.id});
        expect(tab.props.accessibilityRole).toBe('tab');
        expect(tab.props.accessibilityHint).toBe(item.hint);
        expect(tab.props.accessibilityState)
          .toEqual({selected: item.id === 'operations'});
        expect(tab.props.style[0].minHeight).toBeGreaterThanOrEqual(
          layoutTokens.minTouchTarget,
        );
        expect(tab.props.style[0].width).toBe(wrapped ? '50%' : undefined);
        expect(tab.props.style[0].flex).toBe(wrapped ? undefined : 1);
        const title = renderer.root.findAllByType(Text)
          .find(node => node.props.children === item.title);
        expect(title?.props.allowFontScaling).toBe(true);
        expect(title?.props.numberOfLines).toBeUndefined();
      }
      act(() => renderer.root.findByProps({testID: 'nav-settings'}).props.onPress());
      expect(onSelectRoute).toHaveBeenCalledWith('settings');
      act(() => renderer.unmount());
    }
  },
);

test.each(['light', 'dark'] as const)(
  'tablet keeps a vertical accessible menu with full scalable hints in %s',
  scheme => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    const palette = getPosPalette(scheme);
    act(() => {
      renderer = ReactTestRenderer.create(
        <PosNavigationMenu
          route="home"
          tablet={true}
          fontScale={2}
          palette={palette}
          onSelectRoute={jest.fn()}
        />,
      );
    });

    const landmark = renderer.root
      .findAllByProps({accessibilityLabel: 'Ana gezinme'})
      .find(node => node.props.style !== undefined);
    expect(landmark!.props.style.flexDirection).toBe('column');
    expect(landmark!.props.style.flexWrap).toBe('nowrap');

    for (const item of NAV_ITEMS) {
      const tab = renderer.root.findByProps({testID: 'nav-' + item.id});
      expect(tab.props.style[0].minHeight).toBeGreaterThanOrEqual(56);
      expect(tab.props.style[0].width).toBeUndefined();
      expect(tab.props.accessibilityLabel).toBe(item.title);
      const hint = renderer.root.findAllByType(Text)
        .find(node => node.props.children === item.hint);
      expect(hint?.props.allowFontScaling).toBe(true);
      expect(hint?.props.numberOfLines).toBeUndefined();
    }
    act(() => renderer.unmount());
  },
);

test('large-text layout does not bypass role-scoped route visibility', () => {
  for (const tablet of [false, true]) {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <PosNavigationMenu
          route="home"
          tablet={tablet}
          fontScale={2}
          visibleRoutes={['home', 'settings']}
          palette={getPosPalette('dark')}
          onSelectRoute={jest.fn()}
        />,
      );
    });
    expect(renderer.root.findAllByProps({testID: 'nav-home'}).length)
      .toBeGreaterThan(0);
    expect(renderer.root.findAllByProps({testID: 'nav-settings'}).length)
      .toBeGreaterThan(0);
    expect(renderer.root.findAllByProps({testID: 'nav-operations'})).toHaveLength(0);
    expect(renderer.root.findAllByProps({testID: 'nav-price-lookup'})).toHaveLength(0);
    expect(JSON.stringify(renderer.toJSON())).not.toContain('SECRET_TOKEN');
    expect(JSON.stringify(renderer.toJSON())).not.toContain('Ödeme onaylandı');
    act(() => renderer.unmount());
  }
});
