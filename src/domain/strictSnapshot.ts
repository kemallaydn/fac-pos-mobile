/** Copy data descriptors once: validators must never execute or reread an accessor. */
export function dataRecord(value: unknown, keys: readonly string[]): Readonly<Record<string, unknown>> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Plain data snapshot required');
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) { throw new Error('Plain data snapshot required'); }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const ownKeys = Reflect.ownKeys(descriptors);
  if (ownKeys.length !== keys.length || !ownKeys.every(key => typeof key === 'string' && keys.includes(key))) {
    throw new Error('Snapshot fields changed');
  }
  const snapshot: Record<string, unknown> = Object.create(null);
  for (const key of keys) {
    const descriptor = descriptors[key];
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
      throw new Error('Snapshot accessors are forbidden');
    }
    snapshot[key] = descriptor.value;
  }
  return Object.freeze(snapshot);
}

/** Dense arrays only. Sparse slots, accessor indices and attached fields are not JSON records. */
export function dataArray(value: unknown, maxLength: number): readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) {
    throw new Error('Dense data array required');
  }
  const descriptors = Object.getOwnPropertyDescriptors(value as object);
  const length = descriptors.length.value;
  if (!Number.isSafeInteger(length) || length < 0 || length > maxLength ||
      Reflect.ownKeys(descriptors).length !== length + 1) { throw new Error('Invalid data array length'); }
  const snapshot: unknown[] = [];
  for (let index = 0; index < length; index++) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
      throw new Error('Sparse or accessor array rejected');
    }
    snapshot.push(descriptor.value);
  }
  return Object.freeze(snapshot);
}
