import {
  inspectLegacyHopiPayCode,
  LEGACY_HOPIPAY_SOURCE,
} from '../src/features/legacy/legacyHopiPayCodeEvidence';

test('pinned legacy source conflicts on checkInput modal 11 vs payment catalog/record/handler 13', () => {
  const source = LEGACY_HOPIPAY_SOURCE;
  expect(source.repository).toBe('kemallaydn/mobile-sales-new');
  expect(source.commit).toBe('6e58d67e28e2383cfb5152a43b7ae5d874d92718');
  expect(source.path).toBe('src/screens/Payment/utils.js');
  expect(source.paymentTypesCode).toBe(13);
  expect(source.checkInputModalCode).toBe(11);
  expect(source.addPaymentCode).toBe(13);
  expect(source.handlerDefaultCode).toBe(13);
  expect(source.distinctHopiPointsCode).toBe(10);
  expect(source.paymentTypesCode).not.toBe(source.checkInputModalCode);
  expect(source.addPaymentCode).toBe(source.handlerDefaultCode);
  expect(Object.isFrozen(source)).toBe(true);
});

test.each([11, 13])('the ambiguous legacy HopiPay code %i cannot authorize a provider or payment', code => {
  expect(inspectLegacyHopiPayCode(code)).toEqual({
    kind: 'CONFLICT_BLOCKED', providerApproved: false, paymentAllowed: false,
  });
});

test.each([0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 12, 14, 100])(
  'another legacy code %i is not silently redirected to HopiPay or approved',
  code => {
    expect(inspectLegacyHopiPayCode(code)).toEqual({
      kind: 'OTHER_UNVERIFIED_CODE',
      providerApproved: false,
      paymentAllowed: false,
    });
  },
);

test.each([undefined, null, true, false, '', '11', '13', 11.5, 13.01, -1, NaN, Infinity, -Infinity, {}, []])(
  'malformed or nonnumeric payment type %p is refused instead of coerced',
  value => {
    expect(inspectLegacyHopiPayCode(value)).toEqual({
      kind: 'INVALID_CODE', providerApproved: false, paymentAllowed: false,
    });
  },
);

test('source ambiguity cannot be resolved by comparing mapped type without signed provider evidence', () => {
  const source = LEGACY_HOPIPAY_SOURCE;
  const observed = [
    source.paymentTypesCode,
    source.checkInputModalCode,
    source.addPaymentCode,
    source.handlerDefaultCode,
  ];
  expect(new Set(observed)).toEqual(new Set([11, 13]));
  for (const value of observed) {
    expect(inspectLegacyHopiPayCode(value).paymentAllowed).toBe(false);
    expect(inspectLegacyHopiPayCode(value).providerApproved).toBe(false);
  }
});
