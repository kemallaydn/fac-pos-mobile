/**
 * Safe, local-only duration of a single authorized catalog HTTP lookup.
 * This is neither physical scanner focus latency nor an HTTP server SLA.
 * No barcode, merchant, access token, error body or provider ID is captured.
 */
export function captureLookupClockMs(): number {
  // RN's TypeScript lib can omit the DOM Performance global even when
  // Hermes/JSC supplies it. Read the optional native clock structurally.
  const nativePerformance = (globalThis as unknown as {
    performance?: {now?: () => number};
  }).performance;
  if (typeof nativePerformance?.now === 'function') {
    return nativePerformance.now();
  }
  // Fallback for runtimes without Performance API. Wall-clock jumps are
  // rejected by the same duration bounds instead of producing fake timings.
  return Date.now();
}

/** Return a bounded approximate millisecond duration, or no observation. */
export function getLookupDurationMs(start: number, finish: number): number | null {
  if (!Number.isFinite(start) || !Number.isFinite(finish)) return null;
  const elapsed = finish - start;
  if (elapsed < 0 || elapsed > 120_000) return null;
  return Math.round(elapsed);
}
