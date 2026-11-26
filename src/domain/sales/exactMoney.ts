export type CurrencyUnit = Readonly<{code: string; minorDigits: number}>;
const maxMinor = 9223372036854775807n;

/** Canonical unsigned Java long decimal. Never round financial values through Number. */
export function minorAmount(value: unknown): bigint {
  if (typeof value !== 'string' || !/^(0|[1-9][0-9]{0,18})$/.test(value)) {
    throw new Error('Canonical minor-unit decimal required');
  }
  const amount = BigInt(value);
  if (amount > maxMinor) { throw new Error('Minor-unit amount exceeds backend range'); }
  return amount;
}

export function minorDecimal(value: bigint): string {
  if (typeof value !== 'bigint' || value < 0n || value > maxMinor) {
    throw new Error('Minor-unit amount exceeds backend range');
  }
  return value.toString();
}

export function currencyUnit(value: unknown): CurrencyUnit {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== 2 ||
      !Object.prototype.hasOwnProperty.call(value, 'code') ||
      !Object.prototype.hasOwnProperty.call(value, 'minorDigits')) {
    throw new Error('Explicit currency and minor-unit scale required');
  }
  const unit = value as Record<string, unknown>;
  if (typeof unit.code !== 'string' || !/^[A-Z]{3}$/.test(unit.code) ||
      !Number.isInteger(unit.minorDigits) || (unit.minorDigits as number) < 0 ||
      (unit.minorDigits as number) > 3) { throw new Error('Invalid currency unit'); }
  return Object.freeze({code: unit.code, minorDigits: unit.minorDigits as number});
}

export function sameCurrency(left: CurrencyUnit, right: CurrencyUnit): boolean {
  const a = currencyUnit(left), b = currencyUnit(right);
  return a.code === b.code && a.minorDigits === b.minorDigits;
}

export function canonicalUuid(value: unknown): string {
  if (typeof value !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value)) {
    throw new Error('Canonical UUID required');
  }
  return value;
}
