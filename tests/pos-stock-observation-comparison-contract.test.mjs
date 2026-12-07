import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

// SAMPLE transport against merged backend #248; NOT live HTTP or approved stock.
const input = {
  accessToken: 'memory-only',
  merchantId: '47b92363-b8a2-4cc3-8dc1-a27782a282c1',
  storeId: 'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2',
  fromId: '3f3a7267-eb6d-47e1-a29b-a90c73c2c98a',
  toId: '3e65f05f-9c82-4c9a-8682-24652be518f1',
};
const comparison = {
  merchantId: input.merchantId, storeId: input.storeId,
  productId: '8c1cce1b-d190-4090-866a-e62040944e5c',
  unitProposalId: 'a5643907-0e37-48e1-8ab9-292ee0c5aa81',
  fromId: input.fromId, toId: input.toId,
  fromCountAtoms: 30, toCountAtoms: 4, deltaCountAtoms: -26,
  status: 'COMPARISON_ONLY_UNVERIFIED',
};
const res = (data, code=200) => ({
  status: code, ok: code >= 200 && code < 300,
  json: async () => data,
});
const make = transport => createPosApiClient({
  baseUrl: 'https://pos.example.test', timeoutMs: 1000, transport,
});
const rejected = kind => e => e instanceof PosApiFailure && e.kind === kind;

test('comparison-only scoped GET has no-store bearer and exact four selectors', async () => {
  const calls=[];
  const api = make(async (url, options) => {
    calls.push({url, options});
    return res(comparison);
  });
  assert.deepEqual(await api.compareInternalStockObservations(input), comparison);
  assert.equal(calls.length, 1);
  const {url, options}=calls[0], uri=new URL(url);
  assert.equal(uri.pathname,'/api/v1/internal-stock-count-proposals/compare');
  assert.equal(uri.searchParams.size, 4);
  assert.deepEqual(Object.fromEntries(uri.searchParams), {
    merchantId: input.merchantId, storeId: input.storeId,
    fromId: input.fromId, toId: input.toId,
  });
  assert.equal(options.method, 'GET');
  assert.equal(options.headers['Cache-Control'], 'no-store');
  assert.equal(options.headers.Authorization, 'Bearer memory-only');
  assert.equal('body' in options,false);
});

test('reverse ordering and edge delta are valid comparisons, not stock movements', async () => {
  const inverted = {
    ...comparison,
    fromId: input.toId,
    toId: input.fromId,
    fromCountAtoms: 4,
    toCountAtoms: 30,
    deltaCountAtoms: 26,
  };
  assert.deepEqual(
    await make(async () => res(inverted)).compareInternalStockObservations({
      ...input, fromId: input.toId, toId: input.fromId,
    }),
    inverted,
  );
  const extreme = {
    ...comparison,
    fromCountAtoms: 1000000000000,
    toCountAtoms: 0,
    deltaCountAtoms: -1000000000000,
  };
  assert.deepEqual(
    await make(async () => res(extreme)).compareInternalStockObservations(input),
    extreme,
  );
});

test('rejects invalid scope, same IDs, invalid delta and invented stock', async () => {
  let requests=0;
  const api=make(async () => {requests++; return res(comparison);});
  for (const bad of [
    {...input, merchantId:'bad'},
    {...input, storeId:'bad'},
    {...input, toId: input.fromId},
    {...input, accessToken:'abc\nX-Evil'},
  ]) await assert.rejects(api.compareInternalStockObservations(bad), rejected('CONFIGURATION'));
  assert.equal(requests,0);
  for (const response of [
    {...comparison, deltaCountAtoms: 26},
    {...comparison, fromCountAtoms: -3},
    {...comparison, unitProposalId: 'not-uuid'},
    {...comparison, status: 'APPROVED'},
    {...comparison, stockBalance: 12},
    {...comparison, price: 1},
    {...comparison, available: true},
    null,
  ]) {
    await assert.rejects(make(async()=>res(response))
      .compareInternalStockObservations(input),rejected('INVALID_RESPONSE'));
  }
});

test('denied/disabled/offline never synthesize availability or retry', async () => {
  for(const [status,kind] of [[401,'UNAUTHORIZED'],[403,'FORBIDDEN'],
    [404,'HTTP_ERROR'],[503,'HTTP_ERROR']]){
    let n=0;
    await assert.rejects(make(async()=>{n++;return res(comparison,status)})
      .compareInternalStockObservations(input),rejected(kind));
    assert.equal(n,1);
  }
  let count=0;
  await assert.rejects(make(async()=>{count++;throw Error('offline')})
    .compareInternalStockObservations(input),rejected('NETWORK_UNAVAILABLE'));
  assert.equal(count,1);
});
