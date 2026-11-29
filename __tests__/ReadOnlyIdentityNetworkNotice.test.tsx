import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import ReadOnlyIdentityNetworkNotice from '../src/features/network/ReadOnlyIdentityNetworkNotice';
import {
  scopedIdentityRetryVisible, shouldOfferIdentityReadRetry,
} from '../src/features/network/readOnlyIdentityRetryModel';
import {PosApiFailure} from '../src/infrastructure/http/PosApiClient';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

const id = '11111111-1111-4111-8111-111111111111';
const session: PosSessionSnapshot = {
  accessToken: 'TEST_TOKEN_PRIVATE', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id, displayName: 'Test'}, context: {userId: id, merchants: []},
};
const scope = {session, merchantId: 'merchant', storeId: 'store',
  terminalId: 'terminal', barcode: '8690000000001', baseUrl: 'https://pos.example.test'};
const args = {retryScope: scope, session, store: {
  merchantId: 'merchant', storeId: 'store',
}, terminalId: scope.terminalId, barcode: scope.barcode, baseUrl: scope.baseUrl};

test('read-only retry is offered for network/timeout only, never auth or unknown results', () => {
  expect(shouldOfferIdentityReadRetry(new PosApiFailure('TIMEOUT'))).toBe(true);
  expect(shouldOfferIdentityReadRetry(new PosApiFailure('NETWORK_UNAVAILABLE'))).toBe(true);
  expect(shouldOfferIdentityReadRetry(new PosApiFailure('UNAUTHORIZED'))).toBe(false);
  expect(shouldOfferIdentityReadRetry(new PosApiFailure('FORBIDDEN'))).toBe(false);
  expect(shouldOfferIdentityReadRetry(new PosApiFailure('INVALID_RESPONSE'))).toBe(false);
  expect(shouldOfferIdentityReadRetry(new Error('offline'))).toBe(false);
});

test('retry visibility is scoped to original session/store/barcode/terminal/url', () => {
  expect(scopedIdentityRetryVisible(args)).toBe(true);
  expect(scopedIdentityRetryVisible({...args, retryScope: null})).toBe(false);
  expect(scopedIdentityRetryVisible({...args, session: {...session}})).toBe(false);
  expect(scopedIdentityRetryVisible({...args, store: {merchantId: 'merchant', storeId: 'other'}}))
    .toBe(false);
  expect(scopedIdentityRetryVisible({...args, terminalId: 'other'})).toBe(false);
  expect(scopedIdentityRetryVisible({...args, barcode: 'other'})).toBe(false);
  expect(scopedIdentityRetryVisible({...args, baseUrl: 'https://other.example.test'}))
    .toBe(false);
  expect(scopedIdentityRetryVisible({...args, session: {
    ...session, accessTokenExpiresAt: '2000-01-01T00:00:00Z',
  }})).toBe(false);
});

test.each(['light', 'dark'] as const)(
  '%s: network recovery is accessible, 56dp, and disabled callback is fail-closed',
  scheme => {
    const onRetry = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(
      <ReadOnlyIdentityNetworkNotice palette={getPosPalette(scheme)}
        testIDPrefix="catalog" enabled={false} onRetry={onRetry}/>,
    );});
    try {
      const node = renderer.root.findAllByProps({testID: 'catalog-network-retry'})
        .find(x => x.props.accessibilityRole === 'button')!;
      expect(node.props.disabled).toBe(true);
      expect(node.props.accessibilityState).toEqual({disabled: true});
      expect(node.props.accessibilityLabel).toBe('Ürün kimliği sorgusunu yeniden dene');
      expect(node.props.style[0].minHeight).toBe(layoutTokens.minTouchTarget);
      expect(layoutTokens.minTouchTarget).toBeGreaterThanOrEqual(56);
      act(() => {node.props.onPress();});
      expect(onRetry).not.toHaveBeenCalled();
      expect(renderer.root.findAllByProps({testID: 'catalog-network-notice'}).length)
        .toBeGreaterThan(0);
    } finally {act(() => renderer.unmount());}
  },
);
