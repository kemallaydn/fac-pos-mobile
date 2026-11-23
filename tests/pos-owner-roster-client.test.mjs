import test from 'node:test';
import assert from 'node:assert/strict';
import {createPosApiClient, PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

const merchantId='47b92363-b8a2-4cc3-8dc1-a27782a282c1';
const ownerId='7824fb0d-f924-491d-9c75-92c546fbb936';
const storeId='cf76e9b0-dbc8-4654-b52b-7f9449a4cbd2';
const scope={accessToken:'owner-bearer',merchantId};
const entry={userId:ownerId,displayName:'İşletme sahibi',role:'OWNER',
  posUserActive:true,allActiveStores:true,assignedStoreIds:[]};
const roster={merchantId,operators:[entry],nextAfterUserId:null};
const json=value=>({ok:true,status:200,json:async()=>value});
const api=transport=>createPosApiClient({baseUrl:'https://pos.example.test',transport});
const invalid=kind=>error=>error instanceof PosApiFailure&&error.kind===kind;

test('verified OWNER roster GET has exact merchant path, bearer and no body',async()=>{
  let request;
  const client=api(async (url,init)=>{request={url,init};return json(roster);});
  assert.deepEqual(await client.ownerOperatorRoster(scope),roster);
  const url=new URL(request.url);
  assert.equal(url.pathname,'/api/v1/merchants/'+merchantId+'/operators');
  assert.deepEqual(Object.fromEntries(url.searchParams),{limit:'20'});
  assert.equal(request.init.method,'GET');
  assert.equal(request.init.headers.Authorization,'Bearer owner-bearer');
  assert.equal(request.init.headers['Cache-Control'],'no-store');
  assert.equal(request.init.body,undefined);
  assert.equal(request.init.redirect,'error');
});

test('exclusive cursor and 50 row upper bound are validated before network',async()=>{
  let request;
  const client=api(async (url,init)=>{
    request={url,init};
    return json({...roster,operators:[]});
  });
  assert.deepEqual(await client.ownerOperatorRoster({...scope,afterUserId:ownerId,limit:50}),
    {...roster,operators:[]});
  const query=new URL(request.url).searchParams;
  assert.equal(query.get('afterUserId'),ownerId);
  assert.equal(query.get('limit'),'50');
  assert.equal(query.size,2);
});

test('rejects malformed, monetary, PII, scope and invalid cursor responses',async()=>{
  const malformed=[
    null,{}, {...roster,merchantId:storeId}, {...roster,extra:1},
    {...roster,operators:null},
    {...roster,operators:[{...entry,email:'user@example.test'}]},
    {...roster,operators:[{...entry,price:100}]},
    {...roster,operators:[{...entry,userId:'not-a-uuid'}]},
    {...roster,operators:[{...entry,role:'SUPER_ADMIN'}]},
    {...roster,operators:[{...entry,assignedStoreIds:[storeId]}]},
    {...roster,operators:[{...entry,allActiveStores:false}]},
    {...roster,operators:[entry,entry]},
    {...roster,operators:[{...entry,assignedStoreIds:[]}, {...entry,userId:storeId,role:'CASHIER',allActiveStores:false,assignedStoreIds:[storeId,storeId]}]},
    {...roster,operators:[entry],nextAfterUserId:storeId},
    {...roster,operators:[entry],nextAfterUserId:ownerId},
    {...roster,operators:[],nextAfterUserId:ownerId},
    {...roster,operators:Array.from({length:21},(_,i)=>({...entry,userId:i.toString().padStart(8,'0')+'-0000-4000-8000-000000000001'}))},
  ];
  for(const body of malformed){
    await assert.rejects(api(async()=>json(body)).ownerOperatorRoster(scope),
      invalid('INVALID_RESPONSE'));
  }
});

test('invalid JWT, merchant, limit and cursor never reach transport',async()=>{
  let attempts=0;
  const client=api(async()=>{attempts++;return json(roster);});
  const invalidQueries=[
    {...scope,merchantId:'forged'}, {...scope,limit:0},{...scope,limit:51},
    {...scope,limit:1.2},{...scope,afterUserId:'bad'},
    {...scope,accessToken:'owner\nX-Identity-Id: admin'},
    null,
  ];
  for(const input of invalidQueries){
    await assert.rejects(client.ownerOperatorRoster(input),invalid('CONFIGURATION'));
  }
  assert.equal(attempts,0);
});

test('401, 403 and network loss never manufacture a roster or retry',async()=>{
  for(const status of [401,403,404,500]){
    await assert.rejects(api(async()=>({ok:false,status,json:async()=>null}))
      .ownerOperatorRoster(scope),e=>e instanceof PosApiFailure&&e.status===status);
  }
  let attempts=0;
  await assert.rejects(api(async()=>{attempts++;throw Error('offline')})
    .ownerOperatorRoster(scope),invalid('NETWORK_UNAVAILABLE'));
  assert.equal(attempts,1);
});

test('strict server order and exclusive UUID cursor prevent duplicate or reversed staff pages',async()=>{
  const second={...entry,userId:storeId,displayName:'Kasiyer',role:'CASHIER',
    allActiveStores:false,assignedStoreIds:[]};
  const valid={merchantId,operators:[entry,second],nextAfterUserId:storeId};
  const first=await api(async()=>json(valid)).ownerOperatorRoster({...scope,limit:2});
  assert.deepEqual(first.operators.map(x=>x.userId),[ownerId,storeId]);
  assert.equal(first.nextAfterUserId,storeId);

  await assert.rejects(api(async()=>json({...valid,operators:[second,entry]}))
    .ownerOperatorRoster({...scope,limit:2}),invalid('INVALID_RESPONSE'));
  await assert.rejects(api(async()=>json({...roster,operators:[entry]}))
    .ownerOperatorRoster({...scope,afterUserId:storeId}),invalid('INVALID_RESPONSE'));

  const next=await api(async()=>json({...roster,operators:[second]}))
    .ownerOperatorRoster({...scope,afterUserId:ownerId});
  assert.equal(next.operators[0].userId,storeId);
});
