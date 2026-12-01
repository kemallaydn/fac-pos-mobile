import {useRef} from 'react';

type BarcodeIntent = Readonly<{barcode: string}>;

/**
 * A terminal can stay authorized while its input changes A -> B -> A.
 * Retained native Enter/search handlers must not revive an earlier read
 * intent merely because the current barcode string matches again.
 *
 * Separate rendered-input and submit identities let a scanner send multiple
 * onChangeText events in one React batch without trusting old Enter events.
 * This only protects a read-only UI intent, never price/device authority.
 */
export function useBarcodeReadIntent(barcode: string) {
  const rendered = useRef<BarcodeIntent>({barcode});
  if (rendered.current.barcode !== barcode) rendered.current = {barcode};
  const boundInput = rendered.current;

  const latestRead = useRef<BarcodeIntent>(boundInput);
  if (latestRead.current.barcode !== barcode) latestRead.current = {barcode};
  const boundRead = latestRead.current;

  const isInputCurrent = (): boolean => rendered.current === boundInput;
  const canSubmit = (): boolean =>
    isInputCurrent() && latestRead.current === boundRead;

  const acceptInput = (next: string): boolean => {
    if (!isInputCurrent()) return false;
    // Invalidate old Enter/search synchronously, even before React rerenders.
    latestRead.current = {barcode: next};
    return true;
  };

  const invalidate = (next: string = barcode): void => {
    latestRead.current = {barcode: next};
  };

  return {acceptInput, canSubmit, invalidate};
}
