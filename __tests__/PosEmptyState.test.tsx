import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import PosEmptyState from '../src/design-system/components/PosEmptyState';
import CashierOverview from '../src/features/cashier/CashierOverview';
import {getPosPalette} from '../src/design-system/posTheme';

test.each(['light', 'dark'] as const)(
  'empty and restricted states use semantic accessible colors in %s mode',
  scheme => {
    for (const variant of ['empty', 'restricted'] as const) {
      const message = variant === 'empty'
        ? 'Ürün ekledikçe son okutulanlar burada görünür.'
        : 'Ürünleri görmek için yetkili mağaza oturumu gerekli.';
      let renderer!: ReactTestRenderer.ReactTestRenderer;
      act(() => {
        renderer = ReactTestRenderer.create(
          <PosEmptyState
            palette={getPosPalette(scheme)}
            textTestID="sample-empty"
            message={message}
            variant={variant}
          />,
        );
      });
      const node = renderer.root.findByProps({testID: 'sample-empty'});
      expect(node.props.children).toBe(message);
      expect(node.props.accessibilityLabel).toBe(message);
      expect(node.props.accessibilityRole).toBe('text');
      expect(node.props.style.color).toBe(variant === 'restricted'
        ? getPosPalette(scheme).caution
        : getPosPalette(scheme).muted);
      // React Test Renderer includes a composite Text wrapper and its host.
      // Count rendered native testID occurrences rather than internal fibers.
      const rendered = JSON.stringify(renderer.toJSON());
      expect(rendered.split('"testID":"sample-empty"').length - 1).toBe(1);
      act(() => renderer.unmount());
    }
  },
);

test.each([true, false])(
  'Kasa empty summary keeps exact text/testID and never authorizes money (scoped=%s)',
  scoped => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <CashierOverview
          lines={[{barcode: '8690000000012', stockCode: 'SKU', description: 'Private item', quantity: 1}]}
          palette={getPosPalette(scoped ? 'light' : 'dark')}
          tablet={false}
          scoped={scoped}
        />,
      );
    });
    // With a scoped basket that contains an item, the empty text is absent;
    // without scope, even the old private product identity must be hidden.
    if (scoped) {
      expect(renderer.root.findAllByProps({testID: 'cashier-recent-empty'}))
        .toHaveLength(0);
    } else {
      expect(renderer.root.findByProps({testID: 'cashier-recent-empty'})
        .props.children).toMatch(/yetkili mağaza/);
      expect(renderer.root.findAllByProps({testID: 'cashier-recent-8690000000012'}))
        .toHaveLength(0);
      expect(JSON.stringify(renderer.toJSON())).not.toContain('Private item');
    }
    const payment = renderer.root.findAllByProps({testID: 'cashier-payment-disabled'})
      .find(node => node.props.accessibilityRole === 'button');
    expect(payment?.props.disabled).toBe(true);
    expect(payment?.props.onPress).toBeUndefined();
    expect(renderer.root.findAllByProps({testID: 'cashier-amount-unavailable'}).length)
      .toBeGreaterThan(0);
    act(() => renderer.unmount());
  },
);
