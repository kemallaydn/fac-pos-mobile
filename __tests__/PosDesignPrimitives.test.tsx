import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import PosActionButton from '../src/design-system/components/PosActionButton';
import PosNotice from '../src/design-system/components/PosNotice';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';

test.each(['light', 'dark'] as const)(
  'shared cashier action remains truly disabled and at least 56dp in %s mode',
  scheme => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <PosActionButton
          testID="disabled-checkout"
          palette={getPosPalette(scheme)}
          label="Ödeme henüz kullanılamıyor"
          accessibilityLabel="Ödeme doğrulanmadı"
          disabled={true}
        />,
      );
    });

    const touch = renderer.root.findAllByProps({testID: 'disabled-checkout'})
      .find(node => node.props.accessibilityRole === 'button');
    expect(touch).toBeDefined();
    expect(touch!.props.disabled).toBe(true);
    expect(touch!.props.onPress).toBeUndefined();
    expect(touch!.props.accessibilityState).toEqual({disabled: true});
    expect(touch!.props.style[0].minHeight).toBe(layoutTokens.minTouchTarget);
    expect(layoutTokens.minTouchTarget).toBeGreaterThanOrEqual(56);
    act(() => renderer.unmount());
  },
);

test('shared action invokes a handler only for an explicitly enabled action', () => {
  const onPress = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <PosActionButton
        testID="read-only-navigation"
        palette={getPosPalette('light')}
        label="Detayları göster"
        accessibilityLabel="Detayları göster"
        disabled={false}
        onPress={onPress}
      />,
    );
  });
  const touch = renderer.root.findAllByProps({testID: 'read-only-navigation'})
    .find(node => node.props.accessibilityRole === 'button');
  expect(touch!.props.disabled).toBe(false);
  expect(touch!.props.accessibilityState).toEqual({disabled: false});
  act(() => touch!.props.onPress());
  expect(onPress).toHaveBeenCalledTimes(1);
  act(() => renderer.unmount());
});

test.each(['light', 'dark'] as const)(
  'shared notice states exact unavailable text and does not infer success in %s mode',
  scheme => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <PosNotice
          testID="price-unavailable"
          palette={getPosPalette(scheme)}
          tone="caution"
          title="Ödenecek tutar: Kullanılamıyor"
          message="Fiyat ve terminal doğrulanmadı. Tahsilat kapalı."
        />,
      );
    });
    const view = renderer.root.findAllByProps({testID: 'price-unavailable'})
      .find(node => node.props.accessibilityLiveRegion === 'polite');
    expect(view).toBeDefined();
    expect(view!.props.accessibilityLabel).toContain('Tahsilat kapalı.');
    expect(view!.props.accessible).toBe(true);
    const allText = renderer.toJSON();
    expect(JSON.stringify(allText)).toContain('Ödenecek tutar: Kullanılamıyor');
    expect(JSON.stringify(allText)).not.toContain('Ödeme onaylandı');
    act(() => renderer.unmount());
  },
);

test('HOLD notice announces an unresolved status without a payment action', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <PosNotice
        testID="hold-status"
        palette={getPosPalette('dark')}
        tone="hold"
        title="İşlem sonucu bilinmiyor"
        message="Tekrar tahsilat yapma. Yetkili durum sorgusunu kullan."
      />,
    );
  });
  const hold = renderer.root.findAllByProps({testID: 'hold-status'})
    .find(node => node.props.accessibilityLiveRegion === 'assertive');
  expect(hold).toBeDefined();
  expect(hold!.props.accessibilityLabel).toContain('Tekrar tahsilat yapma');
  expect(renderer.root.findAllByProps({accessibilityRole: 'button'}))
    .toHaveLength(0);
  act(() => renderer.unmount());
});
