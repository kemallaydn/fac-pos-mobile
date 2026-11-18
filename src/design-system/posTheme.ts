/** POS-MOB-003: semantic tokens for handheld and tablet. No vendor SDK. */
export const layoutTokens = Object.freeze({
  tabletBreakpoint: 768,
  minTouchTarget: 56,
  sidebarWidth: 236,
  maxContentWidth: 980,
});

export const space = Object.freeze({
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
});

const light = Object.freeze({
  canvas: '#F3F6FA',
  surface: '#FFFFFF',
  surfaceAlt: '#EDF2F7',
  ink: '#162332',
  muted: '#536375',
  border: '#D5DFE9',
  accent: '#135FC6',
  accentSoft: '#E6F0FF',
  caution: '#744A08',
  cautionSoft: '#FFF2D6',
});

const dark = Object.freeze({
  canvas: '#0D1724',
  surface: '#18283A',
  surfaceAlt: '#243448',
  ink: '#F4F8FC',
  muted: '#B6C7D9',
  border: '#34495F',
  accent: '#A6CEFF',
  accentSoft: '#263F5E',
  caution: '#FFE2A3',
  cautionSoft: '#40341F',
});

export type PosPalette = {
  readonly [Key in keyof typeof light]: string;
};

export function getPosPalette(scheme: 'light' | 'dark' | null | undefined): PosPalette {
  return scheme === 'dark' ? dark : light;
}
