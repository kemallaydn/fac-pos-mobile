/**
 * Safe, local-only duration of a single authorized catalog HTTP lookup.
 * This is neither physical scanner focus latency nor an HTTP server SLA.
 * No barcode, merchant, access token, error body or provider ID is captured.
 */
export function captureLookupClockMs(): number {
  // RN's TypeScript lib can omit the DOM Performance global even when
  // Hermes/JSC supplies it. Read the optional native clock structurally.
  try {
    const nativePerformance = (globalThis as unknown as {
      performance?: {now?: () => number};
    }).performance;
    if (typeof nativePerformance?.now === 'function') {
      const now = nativePerformance.now();
      if (Number.isFinite(now)) return now;
    }
  } catch {
    // Optional runtime diagnostics cannot prevent authorized catalog reads.
  }
  // Non-finite values and clock jumps will be rejected by the duration model.
  try {
    const now = Date.now();
    return Number.isFinite(now) ? now : Number.NaN;
  } catch {
    return Number.NaN;
  }
}

/** Return a bounded approximate millisecond duration, or no observation. */
export function getLookupDurationMs(start: number, finish: number): number | null {
  if (!Number.isFinite(start) || !Number.isFinite(finish)) return null;
  const elapsed = finish - start;
  if (elapsed < 0 || elapsed > 120_000) return null;
  return Math.round(elapsed);
}
