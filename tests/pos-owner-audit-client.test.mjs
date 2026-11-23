import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

const merchantId='47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const eventId='7824fb0d-f924-491d-9c75-92c546fbb936';
const storeId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const at='2026-11-22T10:00:00Z';
const event={eventId,action:'STORE_ASSIGNED',occurredAt:at,
  actorUserId:eventId,subjectId:eventId,storeId,terminalId:null};
const body={merchantId,events:[event],nextBeforeAt:null,nextBeforeId:null};
const scope={accessToken:'verified-owner',merchantId};
const transport=value=>async()=>({ok:true,status:200,json:async()=>value});
const client=fn=>createPosApiClient({baseUrl:'https://pos.example.test',transport:fn});
const invalid=kind=>error=>error instanceof PosApiFailure&&error.kind===kind;

test('strict read-only owner history uses only UUID tenant, bearer, bounded limit and no body',async()=>{
  let request;
  const api=client(async(url,init)=>{
    request={url,init};
    return {ok:true,status:200,json:async()=>body};
  });
  assert.deepEqual(await api.ownerAuditHistory(scope),body);
  assert.equal(new URL(request.url).pathname,
    '/api/v1/merchants/'+merchantId+'/audit-events');
  assert.deepEqual(Object.fromEntries(new URL(request.url).searchParams),{limit:'20'});
  assert.equal(request.init.headers.Authorization,'Bearer verified-owner');
  assert.equal(request.init.method,'GET');
  assert.equal(request.init.body,undefined);
  assert.equal(request.init.redirect,'error');
});

test('timestamp and UUID cursor must both be present and properly encoded',async()=>{
  let address;
  const api=client(async(url)=>{address=url;return {ok:true,status:200,json:async()=>({...body,events:[]})};});
  await api.ownerAuditHistory({...scope,limit:50,beforeAt:at,beforeId:eventId});
  assert.equal(new URL(address).searchParams.get('beforeAt'),at);
  assert.equal(new URL(address).searchParams.get('beforeId'),eventId);
  assert.equal(new URL(address).searchParams.get('limit'),'50');
});

test('strict output forbids raw provider/approval data, unknown action, duplication and cross-tenant',async()=>{
  const cases=[
    null,{}, {...body,merchantId:storeId}, {...body,approvalReference:'SECRET'},
    {...body,events:null},
    {...body,events:[{...event,approvalReference:'SECRET'}]},
    {...body,events:[{...event,providerReference:'VAULTED'}]},
    {...body,events:[{...event,action:'PAYMENT_CAPTURED'}]},
    {...body,events:[{...event,action:'PROVIDER_REFERENCE_VAULTED'}]},
    {...body,events:[{...event,action:'TERMINAL_ACTIVATED',paymentAmount:10}]},
    {...body,events:[{...event,subjectId:'bad'}]},
    {...body,events:[{...event,occurredAt:'yesterday'}]},
    {...body,events:[event,event]},
    {...body,nextBeforeAt:at},
    {...body,nextBeforeId:eventId},
    {...body,nextBeforeAt:at,nextBeforeId:storeId},
    {...body,nextBeforeAt:at,nextBeforeId:eventId},
    {...body,events:[],nextBeforeAt:at,nextBeforeId:eventId},
    {...body,events:Array.from({length:21},(_,i)=>({
      ...event,eventId:String(i).padStart(8,'0')+'-aaaa-4bbb-8ccc-000000000001',
    }))},
  ];
  for(const value of cases){
    await assert.rejects(client(transport(value)).ownerAuditHistory(scope),invalid('INVALID_RESPONSE'));
  }
});

test('input rejects invalid UUIDs, orphan cursor, limit, timestamp and header injection',async()=>{
  let calls=0;
  const api=client(async()=>{calls++;return {ok:true,status:200,json:async()=>body};});
  for(const query of [
    null,{...scope,merchantId:'../admin'}, {...scope,limit:51},
    {...scope,limit:0}, {...scope,limit:1.5},
    {...scope,beforeAt:at}, {...scope,beforeId:eventId},
    {...scope,beforeAt:'NaN',beforeId:eventId},
    {...scope,beforeAt:at,beforeId:'broken'},
    {...scope,accessToken:'owner\nX-Identity-Id: forged'},
  ]) {
    await assert.rejects(api.ownerAuditHistory(query),invalid('CONFIGURATION'));
  }
  assert.equal(calls,0);
});

test('401, 403, 500 and timeouts cannot fake audit history or retry',async()=>{
  for(const status of [401,403,500]){
    await assert.rejects(client(async()=>({status,ok:false,json:async()=>null}))
      .ownerAuditHistory(scope),e=>e instanceof PosApiFailure&&e.status===status);
  }
  let count=0;
  await assert.rejects(client(async()=>{count++;throw new Error('offline')})
    .ownerAuditHistory(scope),invalid('NETWORK_UNAVAILABLE'));
  assert.equal(count,1);
});
