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

/** Nearest rank, only bounded in-memory completed successful lookup samples. */
export const MAX_LOOKUP_SAMPLES=20;
export function appendLookupSample(samples:readonly number[],duration:number|null):readonly number[]{
 if(duration===null||!Number.isSafeInteger(duration)||duration<0||duration>120000)return samples;
 return [...samples.slice(-(MAX_LOOKUP_SAMPLES-1)),duration];
}
export function summarizeLookupSamples(samples:readonly number[]){
 if(samples.length<2||samples.length>MAX_LOOKUP_SAMPLES||samples.some(n=>!Number.isSafeInteger(n)||n<0||n>120000))return null;
 const ordered=[...samples].sort((a,b)=>a-b);
 return {count:ordered.length,p50:ordered[Math.ceil(ordered.length*0.5)-1],p95:ordered[Math.ceil(ordered.length*0.95)-1]};
}
