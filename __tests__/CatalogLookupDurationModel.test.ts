import {
  getLookupDurationMs,
  captureLookupClockMs,
} from '../src/features/catalog/catalogLookupDurationModel';

test.each([
  [10, 10, 0],
  [1, 2.6, 2],
  [100, 9100, 9000],
  [1, 120001, 120000],
] as const)('bounded local HTTP duration %s -> %s is %s ms', (start, end, expected) => {
  expect(getLookupDurationMs(start, end)).toBe(expected);
});

test.each([
  [9, 8], [0, Number.NaN], [Number.POSITIVE_INFINITY, 9],
  [0, 120001], [Number.NEGATIVE_INFINITY, 0],
] as const)('invalid or clock-jumped duration %s -> %s is ignored', (start, end) => {
  expect(getLookupDurationMs(start, end)).toBeNull();
});

test('monotonic or bounded-fallback clock produces a finite safe measurement', () => {
  expect(Number.isFinite(captureLookupClockMs())).toBe(true);
});


test('a failing optional native clock cannot break HTTP timing capture', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'performance');
  try {
    Object.defineProperty(globalThis, 'performance', {
      configurable: true, value: {now: () => {throw new Error('broken clock');}},
    });
    expect(Number.isFinite(captureLookupClockMs())).toBe(true);
    Object.defineProperty(globalThis, 'performance', {
      configurable: true, value: {now: () => Number.NaN},
    });
    expect(Number.isFinite(captureLookupClockMs())).toBe(true);
  } finally {
    if (original) Object.defineProperty(globalThis, 'performance', original);
    else Reflect.deleteProperty(globalThis, 'performance');
  }
});
