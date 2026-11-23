import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

const scope={
  accessToken:'verified-bearer-token',
  merchantId:'47b92363-b8a2-4cc3-8dc1-a27782a282c1',
  storeId:'cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2',
  terminalId:'3f3a7267-eb6d-47e1-a29b-a90c73c2c98a',
};
const draftId='7824fb0d-f924-491d-9c75-92c546fbb936';
const api=transport=>createPosApiClient({baseUrl:'https://pos.example.test',transport});
const invalid=kind=>error=>error instanceof PosApiFailure && error.kind===kind;

test('DELETE uses strictly scoped author bearer and optimistic version, no body',async()=>{
  let captured;
  const client=api(async (url,init)=>{
    captured={url,init};
    return {ok:true,status:204,json:async()=>{throw Error('204 must not parse JSON')}};
  });
  assert.equal(await client.deleteIdentityDraft({...scope,draftId,expectedVersion:3}),undefined);
  const url=new URL(captured.url);
  assert.equal(url.pathname,'/api/v1/identity-drafts/'+draftId);
  assert.deepEqual(Object.fromEntries(url.searchParams),{
    merchantId:scope.merchantId,storeId:scope.storeId,
    terminalId:scope.terminalId,expectedVersion:'3',
  });
  assert.equal(captured.init.method,'DELETE');
  assert.equal(captured.init.body,undefined);
  assert.equal(captured.init.headers.Authorization,'Bearer '+scope.accessToken);
  assert.equal(captured.init.headers['Content-Type'],undefined);
  assert.equal(captured.init.redirect,'error');
});

test('invalid version, draft, scope and bearer fail before transport',async()=>{
  let calls=0;
  const client=api(async()=>{calls++;return {ok:true,status:204}});
  for(const input of [
    {...scope,draftId,expectedVersion:0},
    {...scope,draftId,expectedVersion:-1},
    {...scope,draftId,expectedVersion:1.2},
    {...scope,draftId:'not-uuid',expectedVersion:1},
    {...scope,draftId,expectedVersion:1,storeId:'x'},
    {...scope,draftId,expectedVersion:1,accessToken:'x\nAuthorization: stolen'},
  ]){
    await assert.rejects(client.deleteIdentityDraft(input),invalid('CONFIGURATION'));
  }
  assert.equal(calls,0);
});

test('403, 409 and missing 204 never claim deletion',async()=>{
  for(const status of [401,403,409,500]){
    await assert.rejects(
      api(async()=>({ok:false,status,json:async()=>({})}))
        .deleteIdentityDraft({...scope,draftId,expectedVersion:3}),
      e=>e instanceof PosApiFailure&&e.status===status);
  }
  await assert.rejects(
    api(async()=>({ok:true,status:200,json:async()=>null}))
      .deleteIdentityDraft({...scope,draftId,expectedVersion:3}),
    invalid('HTTP_ERROR'));
});

test('lost DELETE response is UNKNOWN with exactly one network attempt',async()=>{
  let calls=0;
  const client=api(async()=>{calls++;throw new Error('network lost after dispatch')});
  await assert.rejects(client.deleteIdentityDraft({...scope,draftId,expectedVersion:3}),
    invalid('NETWORK_UNAVAILABLE'));
  assert.equal(calls,1);
});
