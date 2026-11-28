import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import ConnectivityPanel, {
  getPingNoticeTone,
} from '../src/features/connectivity/ConnectivityPanel';
import type {ConnectionStage} from '../src/features/connectivity/connectionStatus';
import {getPosPalette} from '../src/design-system/posTheme';

test.each([
  ['idle', 'neutral'],
  ['checking', 'neutral'],
  ['process-reachable', 'neutral'],
  ['invalid-url', 'caution'],
  ['timeout', 'caution'],
  ['unreachable', 'caution'],
  ['unexpected', 'caution'],
] as const)(
  'a read-only ping stage %s maps only to a %s notice',
  (stage: ConnectionStage, tone) => {
    expect(getPingNoticeTone(stage)).toBe(tone);
  },
);

test.each(['light', 'dark'] as const)(
  'initial ping result uses the shared accessible notice without financial readiness (%s)',
  scheme => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <ConnectivityPanel
          palette={getPosPalette(scheme)}
          baseUrl="https://pos.example.com"
          onBaseUrlChange={jest.fn()}
          locked={true}
        />,
      );
    });
    const notice = renderer.root.findAllByProps({testID: 'backend-ping-result'})
      .find(node => node.props.accessibilityLiveRegion === 'polite');
    expect(notice).toBeDefined();
    expect(notice!.props.accessible).toBe(true);
    expect(notice!.props.accessibilityLabel).toContain('Henüz kontrol edilmedi');
    expect(notice!.props.accessibilityLabel).toContain('HTTPS');
    expect(notice!.props.style.backgroundColor).toBe(getPosPalette(scheme).surfaceAlt);
    expect(notice!.props.accessibilityLabel).not.toMatch(/Ödeme onaylandı|Terminal hazır/);
    const input = renderer.root.findAllByProps({testID: 'backend-base-url-input'})
      .find(node => node.props.placeholderTextColor !== undefined);
    expect(input?.props.editable).toBe(false);
    const ping = renderer.root.findAllByProps({testID: 'backend-ping-button'})
      .find(node => node.props.accessibilityRole === 'button');
    expect(ping).toBeDefined();
    expect(ping!.props.accessibilityLabel).toBe('Servis ping kontrolü yap');
    act(() => renderer.unmount());
  },
);
