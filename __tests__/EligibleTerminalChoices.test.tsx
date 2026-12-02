import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import EligibleTerminalChoices from '../src/features/terminal/EligibleTerminalChoices';
import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';

const terminals = [
  {id: 'terminal-one', code: 'KASA-01'},
  {id: 'terminal-two', code: 'KASA-02'},
] as const;

test.each([
  {variant: 'catalog' as const, scheme: 'light' as const, container: 'catalog-terminal-choices', prefix: 'catalog-terminal-choice-'},
  {variant: 'catalog' as const, scheme: 'dark' as const, container: 'catalog-terminal-choices', prefix: 'catalog-terminal-choice-'},
  {variant: 'price-lookup' as const, scheme: 'light' as const, container: 'price-lookup-terminals', prefix: 'price-lookup-terminal-'},
  {variant: 'price-lookup' as const, scheme: 'dark' as const, container: 'price-lookup-terminals', prefix: 'price-lookup-terminal-'},
])(
  'shared $variant terminal selection preserves radio labels, testIDs, and 56dp ($scheme)',
  ({variant, scheme, container, prefix}) => {
    const onSelect = jest.fn();
    const props = {
      variant, palette: getPosPalette(scheme),
      terminals, selectedTerminalId: 'terminal-one',
      containerTestID: container, choiceTestIDPrefix: prefix,
      onSelect,
    };
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {renderer = ReactTestRenderer.create(<EligibleTerminalChoices {...props} />);});

    const json = JSON.stringify(renderer.toJSON());
    // No fake payment-ready or locally typed terminal options are introduced.
    expect(json.split('"testID":"' + container + '"').length - 1).toBe(1);
    expect(json).toContain('Terminal seç');
    expect(json).not.toContain('Ödeme onaylandı');
    expect(json).not.toContain('Terminal bağlandı');

    const radio = (id: string) => renderer.root.findAllByProps({testID: prefix + id})
      .find(n => n.props.accessibilityRole === 'radio');
    expect(radio('terminal-one')?.props.accessibilityLabel).toBe('Terminal KASA-01');
    expect(radio('terminal-one')?.props.accessibilityState).toEqual({checked: true});
    expect(radio('terminal-two')?.props.accessibilityState).toEqual({checked: false});
    expect(radio('terminal-one')?.props.style[0].minHeight)
      .toBe(layoutTokens.minTouchTarget);
    expect(layoutTokens.minTouchTarget).toBeGreaterThanOrEqual(56);

    act(() => radio('terminal-two')!.props.onPress());
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(terminals[1]);

    act(() => {
      renderer.update(
        <EligibleTerminalChoices {...props} selectedTerminalId="terminal-two"/>,
      );
    });
    expect(radio('terminal-two')!.props.accessibilityState).toEqual({checked: true});
    expect(radio('terminal-one')!.props.accessibilityState).toEqual({checked: false});
    expect(JSON.stringify(renderer.toJSON())).toContain('KASA-02 · SEÇİLİ');
    act(() => renderer.unmount());
  },
);

test('server-returned empty list cannot render arbitrary terminal ID or interactive choice', () => {
  const onSelect = jest.fn();
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <EligibleTerminalChoices
        variant="catalog"
        palette={getPosPalette('dark')}
        terminals={[]}
        selectedTerminalId="forged-local-id"
        containerTestID="empty-eligible"
        choiceTestIDPrefix="catalog-terminal-choice-"
        onSelect={onSelect}
      />,
    );
  });
  expect(renderer.root.findAllByProps({accessibilityRole: 'radio'}))
    .toHaveLength(0);
  expect(onSelect).not.toHaveBeenCalled();
  expect(JSON.stringify(renderer.toJSON())).not.toContain('forged-local-id');
  act(() => renderer.unmount());
});
