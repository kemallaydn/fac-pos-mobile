import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import ReceiptOutcomePreview from '../src/features/receipt/ReceiptOutcomePreview';
import {
  describeReceiptOutcome,
  type ReceiptOutcomeEvidence,
} from '../src/features/receipt/receiptOutcomeModel';
import {getPosPalette} from '../src/design-system/posTheme';

const verified: ReceiptOutcomeEvidence = {
  source: 'AUTHENTICATED_BACKEND',
  payment: 'CONFIRMED',
  tms: 'CONFIRMED',
  fiscal: 'CONFIRMED',
  receipt: 'CONFIRMED',
};

test('without independent server evidence there is never a success or a failed/no-charge claim', () => {
  expect(describeReceiptOutcome(null).kind).toBe('HOLD');
  expect(describeReceiptOutcome(undefined).kind).toBe('HOLD');
  expect(describeReceiptOutcome({
    ...verified, source: 'UNVERIFIED_LOCAL',
  }).kind).toBe('HOLD');
  expect(describeReceiptOutcome({
    source: 'UNVERIFIED_LOCAL', payment: 'REJECTED',
    tms: 'NOT_STARTED', fiscal: 'NOT_STARTED', receipt: 'NOT_STARTED',
  }).kind).toBe('HOLD');
});

test.each([
  ['payment pending', {...verified, payment: 'IN_FLIGHT'}],
  ['payment unknown', {...verified, payment: 'UNKNOWN'}],
  ['TMS unknown after confirmed payment', {...verified, tms: 'UNKNOWN'}],
  ['TMS rejection after confirmed payment', {...verified, tms: 'REJECTED'}],
  ['fiscal rejection after confirmed payment', {...verified, fiscal: 'REJECTED'}],
  ['receipt failed after confirmed payment', {...verified, receipt: 'REJECTED'}],
  ['printing pending after payment', {...verified, receipt: 'NOT_STARTED'}],
  ['all incomplete', {
    ...verified, payment: 'NOT_STARTED', tms: 'NOT_STARTED',
    fiscal: 'NOT_STARTED', receipt: 'NOT_STARTED',
  }],
] as const)('%s must stay HOLD rather than issue success or deny an uncertain charge', (_, evidence) => {
  const outcome = describeReceiptOutcome(evidence);
  expect(outcome.kind).toBe('HOLD');
  expect(outcome.tone).toBe('hold');
  expect(outcome.message).toContain('Yeniden tahsilat yapma');
});

test('success requires all four separately confirmed stages in trusted-server fixture', () => {
  const outcome = describeReceiptOutcome(verified);
  expect(outcome.kind).toBe('SUCCESS');
  expect(outcome.title).toContain('Örnek:');
  expect(outcome.message).toContain('Bu bir fiş veya ödeme makbuzu değildir');
});

test('a verified payment decline with no downstream steps is FAILURE, not a failed TMS-after-charge', () => {
  const declined: ReceiptOutcomeEvidence = {
    source: 'AUTHENTICATED_BACKEND',
    payment: 'REJECTED',
    tms: 'NOT_STARTED',
    fiscal: 'NOT_STARTED',
    receipt: 'NOT_STARTED',
  };
  expect(describeReceiptOutcome(declined).kind).toBe('FAILURE');
  expect(describeReceiptOutcome({...declined, tms: 'IN_FLIGHT'}).kind).toBe('HOLD');
  expect(describeReceiptOutcome({...declined, receipt: 'UNKNOWN'}).kind).toBe('HOLD');
});

test.each(['light', 'dark'] as const)(
  'read-only receipt preview is accessible, cautious and has no financial/share actions (%s)',
  scheme => {
    const palette = getPosPalette(scheme);
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(
        <ReceiptOutcomePreview palette={palette} />,
      );
    });
    const notice = renderer.root.findAllByProps({testID: 'receipt-outcome-status'})
      .find(node => typeof node.props.accessibilityLiveRegion === 'string');
    expect(notice).toBeDefined();
    expect(notice!.props.accessibilityLiveRegion).toBe('assertive');
    expect(notice!.props.accessibilityLabel).toContain('HOLD');
    expect(notice!.props.accessibilityLabel).toContain('Yeniden tahsilat yapma');
    expect(notice!.props.style.backgroundColor).toBe(palette.cautionSoft);
    expect(renderer.root.findAllByType(Text)
      .some(node => node.props.accessibilityRole === 'header')).toBe(true);
    expect(renderer.root.findAllByProps({accessibilityRole: 'button'})).toHaveLength(0);
    const tree = JSON.stringify(renderer.toJSON());
    expect(tree).toContain('Canlı ödeme');
    expect(tree).not.toContain('Ödeme onaylandı');
    expect(tree).not.toContain('http:');
    act(() => renderer.unmount());
  },
);

test('even fully confirmed source fixture renders a preview, not a live printable receipt', () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    renderer = ReactTestRenderer.create(
      <ReceiptOutcomePreview palette={getPosPalette('light')} evidence={verified} />,
    );
  });
  const tree = JSON.stringify(renderer.toJSON());
  expect(tree).toContain('Örnek: işlem aşamaları doğrulandı');
  expect(tree).toContain('Salt okunur tasarım örneği');
  expect(renderer.root.findAllByProps({accessibilityRole: 'button'})).toHaveLength(0);
  expect(renderer.root.findAllByProps({testID: 'receipt-print-button'})).toHaveLength(0);
  expect(renderer.root.findAllByProps({testID: 'receipt-send-button'})).toHaveLength(0);
  act(() => renderer.unmount());
});
