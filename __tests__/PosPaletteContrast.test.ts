import {getPosPalette, layoutTokens} from '../src/design-system/posTheme';

/** WCAG 2.x normal-text contrast calculation on existing hex theme tokens. */
function relativeLuminance(hex: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) {
    throw new Error('Expected an opaque #RRGGBB semantic color');
  }
  const channels = [1, 3, 5].map(start => {
    const component = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return component <= 0.04045
      ? component / 12.92
      : ((component + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] +
    0.0722 * channels[2];
}

function contrastRatio(first: string, second: string): number {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const bodyPairs = [
  ['ink', 'canvas'],
  ['ink', 'surface'],
  ['ink', 'surfaceAlt'],
  ['muted', 'surface'],
  ['muted', 'surfaceAlt'],
  ['muted', 'canvas'],
  // Selected tab labels, caution notices and disabled-finance status copy.
  ['accent', 'accentSoft'],
  ['accent', 'surface'],
  ['caution', 'cautionSoft'],
  // Primary action text is surface color on a contrasting accent fill.
  ['surface', 'accent'],
] as const;

test.each(['light', 'dark'] as const)(
  'retail POS %s semantic text pairs satisfy WCAG AA >= 4.5:1',
  scheme => {
    const palette = getPosPalette(scheme);
    for (const [foreground, background] of bodyPairs) {
      const ratio = contrastRatio(palette[foreground], palette[background]);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    }
  },
);

test('hex decoding is exact and refuses alpha, malformed and non-token colors', () => {
  expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 8);
  expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 8);
  expect(() => contrastRatio('#ff000080', '#ffffff')).toThrow(/RRGGBB/);
  expect(() => contrastRatio('rgba(0,0,0,0)', '#ffffff'))
    .toThrow(/RRGGBB/);
  expect(() => contrastRatio('#gggggg', '#ffffff')).toThrow(/RRGGBB/);
});

test('touch minimum is unchanged: a contrast test alone is not Android device acceptance', () => {
  expect(layoutTokens.minTouchTarget).toBeGreaterThanOrEqual(56);
});
