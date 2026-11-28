import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import PosTextField from '../src/design-system/components/PosTextField';
import ConnectivityPanel from '../src/features/connectivity/ConnectivityPanel';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';

test.each(['light', 'dark'] as const)(
  'shared HTTPS field keeps a readable controlled URL input in %s mode',
  scheme => {
    const onChangeText = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <PosTextField
          palette={getPosPalette(scheme)}
          testID="test-https-field"
          accessibilityLabel="Sunucu HTTPS adresi"
          accessibilityHint="Yalnızca test ortamı"
          value="https://pos.example.com"
          onChangeText={onChangeText}
          editable={true}
          placeholder="https://pos.example.com"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          maxLength={250}
        />,
      );
    });
    const input = renderer.root.findAllByProps({testID: 'test-https-field'})
      .find(node => node.props.placeholderTextColor !== undefined);
    expect(input).toBeDefined();
    expect(input!.props.style.minHeight).toBe(layoutTokens.minTouchTarget);
    expect(layoutTokens.minTouchTarget).toBeGreaterThanOrEqual(56);
    expect(input!.props.accessibilityLabel).toBe('Sunucu HTTPS adresi');
    expect(input!.props.accessibilityHint).toBe('Yalnızca test ortamı');
    expect(input!.props.accessibilityState).toEqual({disabled: false});
    expect(input!.props.placeholderTextColor).toBe(getPosPalette(scheme).muted);
    expect(input!.props.keyboardType).toBe('url');
    expect(input!.props.maxLength).toBe(250);
    expect(input!.props.autoCapitalize).toBe('none');
    expect(input!.props.autoCorrect).toBe(false);
    expect(input!.props.value).toBe('https://pos.example.com');
    act(() => input!.props.onChangeText('https://staging.example.com'));
    expect(onChangeText).toHaveBeenCalledWith('https://staging.example.com');
    act(() => renderer.unmount());
  },
);

test('shared field exposes a locked non-editable state without an active input', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <PosTextField
        palette={getPosPalette('dark')}
        testID="locked-field"
        accessibilityLabel="Sunucu HTTPS adresi"
        value="https://pos.example.com"
        onChangeText={jest.fn()}
        editable={false}
      />,
    );
  });
  const input = renderer.root.findAllByProps({testID: 'locked-field'})
    .find(node => node.props.placeholderTextColor !== undefined);
  expect(input!.props.editable).toBe(false);
  expect(input!.props.accessibilityState).toEqual({disabled: true});
  act(() => renderer.unmount());
});

test('connectivity panel still refuses base URL changes during a POS session', () => {
  const onBaseUrlChange = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <ConnectivityPanel
        palette={getPosPalette('light')}
        baseUrl="https://pos.example.com"
        onBaseUrlChange={onBaseUrlChange}
        locked={true}
      />,
    );
  });
  const input = renderer.root.findAllByProps({testID: 'backend-base-url-input'})
    .find(node => node.props.placeholderTextColor !== undefined);
  expect(input!.props.editable).toBe(false);
  expect(input!.props.keyboardType).toBe('url');
  act(() => input!.props.onChangeText('https://foreign.example.com'));
  expect(onBaseUrlChange).not.toHaveBeenCalled();
  const ping = renderer.root.findByProps({testID: 'backend-ping-button'});
  expect(ping.props.accessibilityLabel).toBe('Servis ping kontrolü yap');
  act(() => renderer.unmount());
});
