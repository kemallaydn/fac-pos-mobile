import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import CashierScopeStrip from '../src/features/session/CashierScopeStrip';
import {getPosPalette} from '../src/design-system/posTheme';

const userId = 'acfd3586-5e55-4ac8-a376-dd2d41e15ec5';
const merchantId = 'c05d55dd-ec40-4578-8118-7b69dd81f6af';
const storeId = 'ba470d88-5ddf-48d8-9f69-16b2fc559148';
const session = {
  accessToken: 'SECRET_TOKEN_NOT_VISIBLE',
  accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: userId, displayName: 'Deneme Kasiyer'},
  context: {userId, merchants: [{
    id: merchantId, name: 'Market', role: 'CASHIER' as const,
    stores: [{id: storeId, code: '01', name: 'Şube'}],
  }]},
};
const selection = {merchantId, storeId, merchantName: 'Sahte', storeName: 'Sahte'};

test.each(['light', 'dark'] as const)(
  'a selected scope renders trustworthy context and no payment readiness in %s',
  color => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <CashierScopeStrip palette={getPosPalette(color)}
          session={session} selectedStore={selection} />,
      );
    });
    const root = renderer.root;
    expect(root.findByProps({testID: 'cashier-scope-name'}).props.children)
      .toBe('Kasiyer: Deneme Kasiyer');
    expect(root.findByProps({testID: 'cashier-scope-store'}).props.children)
      .toBe('Mağaza: Market / Şube (01)');
    expect(root.findByProps({testID: 'cashier-scope-terminal'}).props.children)
      .toMatch(/ödeme kapalı/);
    const visibleLabels = [
      'cashier-scope-headline',
      'cashier-scope-name',
      'cashier-scope-store',
      'cashier-scope-role',
      'cashier-scope-terminal',
    ].map(id => String(root.findByProps({testID: id}).props.children)).join(' | ');
    expect(visibleLabels).not.toContain('SECRET_TOKEN_NOT_VISIBLE');
    act(() => renderer.unmount());
  },
);

test('signed-out or wrong store never shows the cashier name', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <CashierScopeStrip palette={getPosPalette('light')}
        session={null} selectedStore={selection} />,
    );
  });
  expect(renderer.root.findAllByProps({testID: 'cashier-scope-name'})).toEqual([]);
  expect(renderer.root.findByProps({testID: 'cashier-scope-headline'}).props.children)
    .toEqual('Oturum kapalı');
  act(() => renderer.update(
    <CashierScopeStrip palette={getPosPalette('light')}
      session={session} selectedStore={{...selection, storeId: 'other'}} />,
  ));
  expect(renderer.root.findAllByProps({testID: 'cashier-scope-name'})).toEqual([]);
  expect(renderer.root.findByProps({testID: 'cashier-scope-headline'}).props.children)
    .toMatch(/mağaza seçilmedi/);
  act(() => renderer.unmount());
});
