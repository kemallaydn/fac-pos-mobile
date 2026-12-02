import {getLookupDurationMs} from '../src/features/catalog/catalogLookupDurationModel';

describe('POS-UX-066 shared read-only HTTP lookup duration limits', () => {
  test('accepts a finite, rounded duration in the allowed interval', () => {
    expect(getLookupDurationMs(10, 12.8)).toBe(3);
    expect(getLookupDurationMs(50, 50)).toBe(0);
    expect(getLookupDurationMs(0, 120000)).toBe(120000);
  });
  test('rejects invalid, negative and excessive measurements', () => {
    expect(getLookupDurationMs(10, 9)).toBeNull();
    expect(getLookupDurationMs(0, 120001)).toBeNull();
    expect(getLookupDurationMs(Number.NaN, 1)).toBeNull();
    expect(getLookupDurationMs(1, Number.POSITIVE_INFINITY)).toBeNull();
  });
});
