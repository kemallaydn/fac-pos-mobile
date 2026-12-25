import {AppState} from 'react-native';
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import PriceLookupPanel from '../src/features/price-lookup/PriceLookupPanel';
import {getPosPalette} from '../src/design-system/posTheme';

test.each(['light', 'dark'] as const)(
  'unverified price remains an accessible caution, not zero or checkout-ready (%s)',
  scheme => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <PriceLookupPanel
          palette={getPosPalette(scheme)}
          baseUrl="https://pos.example.test"
          session={null}
          selectedStore={null}
        />,
      );
    });
    // Stable old testID belongs to one existing wrapper, not the new
    // PosNotice composite/host pair.
    expect(renderer.root.findByProps({testID: 'price-lookup-amount-unavailable'}))
      .toBeDefined();
    const notice = renderer.root
      .findAllByProps({testID: 'price-lookup-price-unavailable-notice'})
      .find(node => node.props.accessibilityLiveRegion === 'polite');
    expect(notice).toBeDefined();
    expect(notice!.props.accessible).toBe(true);
    expect(notice!.props.accessibilityLabel)
      .toContain('Fiyat: Kullanılamıyor');
    expect(notice!.props.accessibilityLabel)
      .toContain('Buradan satış veya tahsilat yapılamaz.');
    expect(notice!.props.style.backgroundColor)
      .toBe(getPosPalette(scheme).cautionSoft);

    expect(renderer.root.findByProps({testID: 'price-lookup-locked'}))
      .toBeDefined();
    expect(renderer.root.findAllByProps({testID: 'price-lookup-found'}))
      .toHaveLength(0);
    expect(JSON.stringify(renderer.toJSON())).not.toContain('Ödeme onaylandı');
    act(() => renderer.unmount());
  },
);

const priorIdentityReadLifecycle=AppState.currentState;
beforeEach(()=>{AppState.currentState='active';});
afterEach(()=>{AppState.currentState=priorIdentityReadLifecycle;});
