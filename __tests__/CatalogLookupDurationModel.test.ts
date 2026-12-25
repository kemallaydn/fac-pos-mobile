import {
  getLookupDurationMs,
  captureLookupClockMs, appendLookupSample, summarizeLookupSamples,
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

test('nearest rank local sample window is bounded and excludes invalid samples',()=>{
  let samples:readonly number[]=[];
  for(let i=1;i<=25;i++)samples=appendLookupSample(samples,i);
  expect(samples).toHaveLength(20);expect(samples[0]).toBe(6);
  expect(summarizeLookupSamples(samples)).toEqual({count:20,p50:15,p95:24});
  expect(appendLookupSample(samples,-1)).toBe(samples);
  expect(appendLookupSample(samples,null)).toBe(samples);
  expect(summarizeLookupSamples([1])).toBeNull();
});
