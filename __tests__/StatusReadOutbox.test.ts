import {createStatusReadOutbox,type NativeStatusReadOutbox} from '../src/infrastructure/sqlite/StatusReadOutbox';
import {createStatusReadWorker} from '../src/features/synchronization/createStatusReadWorker';
import {decodeStatusReadWork,statusReadTarget,type StatusReadWork,type StatusReadTarget} from '../src/features/synchronization/statusReadOutboxModel';
import {PosApiFailure,type CurrentPosContext} from '../src/infrastructure/http/PosApiClient';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';

const id=(n:number)=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
const scope={origin:'https://pos.example',actorId:id(1),merchantId:id(2),storeId:id(3)};
const sale:StatusReadTarget={kind:'SALE_STATUS',terminalId:id(4),clientTransactionId:id(5)};
const hold:StatusReadTarget={kind:'HOLD_REVIEW_STATUS',terminalId:id(4),clientTransactionId:id(5),
  caseId:id(6),requestId:id(7),evidenceId:id(8)};
const context:CurrentPosContext={userId:id(1),merchants:[{id:id(2),name:'Merchant',role:'OWNER',
  stores:[{id:id(3),code:'ST',name:'Store'},{id:id(30),code:'ST2',name:'Other'}]}]};
const session:PosSessionSnapshot={accessToken:'volatile-token',accessTokenExpiresAt:'2099-01-01T00:00:00Z',
  user:{id:id(1),displayName:'Operator'},context};
const input={baseUrl:scope.origin,session,merchantId:scope.merchantId,storeId:scope.storeId};
function work(target:StatusReadTarget=sale,leased=true,attempts=1):StatusReadWork {
  return {kind:target.kind,intentId:target.kind==='SALE_STATUS'?target.clientTransactionId:target.requestId,
    terminalId:target.terminalId,clientTransactionId:target.clientTransactionId,
    caseId:target.kind==='HOLD_REVIEW_STATUS'?target.caseId:null,requestId:target.kind==='HOLD_REVIEW_STATUS'?target.requestId:null,
    evidenceId:target.kind==='HOLD_REVIEW_STATUS'?target.evidenceId:null,referenceDigest:'a'.repeat(64),
    state:leased?'LEASED':'READY',attempts:leased?attempts:0,version:leased?attempts*2-1:0,nextAttemptAt:1000,
    leaseToken:leased?id(90):null,leaseUntil:leased?31000:null};
}
function fixture(target:StatusReadTarget=sale,attempts=1) {
  let current=true;
  const client={context:jest.fn(async()=>context),saleRecoveryStatus:jest.fn(async()=>({
    merchantId:scope.merchantId,storeId:scope.storeId,terminalId:target.terminalId,clientTransactionId:target.clientTransactionId,
    quoteBound:false,tenderJournalPresent:false,lifecycleJournalPresent:false,localCancellationRecorded:false,openReconciliation:true,
  })),saleRecoveryReviewStatus:jest.fn(async()=>({
    merchantId:scope.merchantId,storeId:scope.storeId,terminalId:target.terminalId,clientTransactionId:target.clientTransactionId,
    caseId:id(6),entry:{requestId:id(7),evidenceId:id(8),ownRequest:true,requestedAt:'2026-11-26T08:00:00Z',
      expiresAt:'2026-11-26T08:05:00Z',state:'PENDING' as const,decidedAt:null},
  }))};
  const journal={enqueue:jest.fn(async()=>work(target,false)),claim:jest.fn(async():Promise<StatusReadWork|null>=>work(target,true,attempts)),
    observe:jest.fn(async()=>{}),defer:jest.fn(async()=>{})};
  const deps={clientForOrigin:jest.fn(()=>client),journal,isCurrent:()=>current};
  return {client,journal,deps,worker:createStatusReadWorker(deps),invalidate:()=>{current=false;}};
}

describe('durable status-read worker',()=>{
  it('prepares exact immutable work only after fresh context and makes no status request',async()=>{
    const f=fixture();
    expect(await f.worker.enqueue(input,sale)).toEqual(work(sale,false));
    expect(f.journal.enqueue).toHaveBeenCalledWith(scope,sale);
    expect(f.client.context).toHaveBeenCalledTimes(1);
    expect(f.client.saleRecoveryStatus).not.toHaveBeenCalled();
  });
  it('observes matching sale metadata after three fresh context checks without clearing source journals',async()=>{
    const f=fixture();
    expect(await f.worker.runOne(input)).toBe('READ_OBSERVED');
    expect(f.client.saleRecoveryStatus).toHaveBeenCalledTimes(1);
    expect(f.client.saleRecoveryReviewStatus).not.toHaveBeenCalled();
    expect(f.client.context).toHaveBeenCalledTimes(3);
    expect(f.journal.observe).toHaveBeenCalledWith(scope,work());
    expect(f.journal.defer).not.toHaveBeenCalled();
  });
  it('reads only the exact own HOLD request and never interprets PENDING as a financial result',async()=>{
    const f=fixture(hold);
    expect(await f.worker.runOne(input)).toBe('READ_OBSERVED');
    expect(f.client.saleRecoveryReviewStatus).toHaveBeenCalledWith({accessToken:session.accessToken,
      merchantId:id(2),storeId:id(3),terminalId:id(4),clientTransactionId:id(5),caseId:id(6),requestId:id(7)});
    expect(f.client.saleRecoveryStatus).not.toHaveBeenCalled();
  });
  it('does not treat an absent queue item as a backend or payment result',async()=>{
    const f=fixture(); f.journal.claim.mockResolvedValue(null);
    expect(await f.worker.runOne(input)).toBe('IDLE');
    expect(f.client.saleRecoveryStatus).not.toHaveBeenCalled();
    expect(f.journal.observe).not.toHaveBeenCalled();
  });
  it.each([{label:'timeout',error:new PosApiFailure('TIMEOUT')},
    {label:'network',error:new PosApiFailure('NETWORK_UNAVAILABLE')},{label:'503',error:new PosApiFailure('HTTP_ERROR',503)}])
  ('defers $label GET failure to the native bounded scheduler',async ({error})=>{
    const f=fixture(); f.client.saleRecoveryStatus.mockRejectedValue(error);
    expect(await f.worker.runOne(input)).toBe('RETRY_SCHEDULED');
    expect(f.client.saleRecoveryStatus).toHaveBeenCalledTimes(1);
    expect(f.journal.defer).toHaveBeenCalledWith(scope,work(),false);
    expect(f.journal.observe).not.toHaveBeenCalled();
  });
  it.each([{label:'404',error:new PosApiFailure('HTTP_ERROR',404)},{label:'forbidden',error:new PosApiFailure('FORBIDDEN')},
    {label:'invalid response',error:new PosApiFailure('INVALID_RESPONSE')},{label:'unexpected failure',error:new Error('unexpected')}])
  ('requires manual review for $label',async ({error})=>{
    const f=fixture(); f.client.saleRecoveryStatus.mockRejectedValue(error);
    expect(await f.worker.runOne(input)).toBe('MANUAL_REVIEW');
    expect(f.journal.defer).toHaveBeenCalledWith(scope,work(),true);
    expect(f.journal.observe).not.toHaveBeenCalled();
  });
  it('does not schedule a sixth attempt',async()=>{
    const f=fixture(sale,5); f.client.saleRecoveryStatus.mockRejectedValue(new PosApiFailure('TIMEOUT'));
    expect(await f.worker.runOne(input)).toBe('MANUAL_REVIEW');
    expect(f.journal.defer).toHaveBeenCalledWith(scope,work(sale,true,5),true);
  });
  it('rejects a foreign sale response and a foreign HOLD owner without observation',async()=>{
    const f=fixture();
    const valid=await f.client.saleRecoveryStatus();
    f.client.saleRecoveryStatus.mockResolvedValue({...valid,storeId:id(300)});
    expect(await f.worker.runOne(input)).toBe('MANUAL_REVIEW');
    expect(f.journal.observe).not.toHaveBeenCalled();
    const h=fixture(hold);
    const own=await h.client.saleRecoveryReviewStatus();
    h.client.saleRecoveryReviewStatus.mockResolvedValue({...own,entry:{...own.entry,ownRequest:false}});
    expect(await h.worker.runOne(input)).toBe('MANUAL_REVIEW');
    expect(h.journal.observe).not.toHaveBeenCalled();
  });
  it('leaves the lease durable when foreground/session generation changes in flight',async()=>{
    const f=fixture();
    f.client.saleRecoveryStatus.mockImplementation(async()=>{f.invalidate();throw new PosApiFailure('TIMEOUT');});
    await expect(f.worker.runOne(input)).rejects.toThrow('session unavailable');
    expect(f.journal.observe).not.toHaveBeenCalled();
    expect(f.journal.defer).not.toHaveBeenCalled();
  });
  it('rejects expired sessions before claiming and owner loss before a HOLD request',async()=>{
    const f=fixture();
    await expect(f.worker.runOne({...input,session:{...session,accessTokenExpiresAt:'2000-01-01T00:00:00Z'}})).rejects.toThrow();
    expect(f.journal.claim).not.toHaveBeenCalled();
    const h=fixture(hold);
    h.client.context.mockResolvedValue({...context,merchants:[{...context.merchants[0],role:'MANAGER'}]});
    expect(await h.worker.runOne(input)).toBe('MANUAL_REVIEW');
    expect(h.client.saleRecoveryReviewStatus).not.toHaveBeenCalled();
  });
  it('does not fall back to an empty queue or network request on native storage failure',async()=>{
    const f=fixture(); f.journal.claim.mockRejectedValue(new Error('storage'));
    await expect(f.worker.runOne(input)).rejects.toThrow('storage');
    expect(f.client.saleRecoveryStatus).not.toHaveBeenCalled();
  });
  it('does not retry a lost observation acknowledgement and a new worker sees durable completion',async()=>{
    const f=fixture();
    f.journal.observe.mockImplementation(async()=>{f.journal.claim.mockResolvedValue(null);throw new Error('ack lost');});
    await expect(f.worker.runOne(input)).rejects.toThrow('ack lost');
    expect(f.journal.defer).not.toHaveBeenCalled();
    expect(await createStatusReadWorker(f.deps).runOne(input)).toBe('IDLE');
    expect(f.client.saleRecoveryStatus).toHaveBeenCalledTimes(1);
  });
  it('fences concurrent calls and refuses a different store on an existing worker',async()=>{
    const f=fixture();
    let release:(value:CurrentPosContext)=>void=()=>{};
    f.client.context.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;}));
    const pending=f.worker.runOne(input);
    await expect(f.worker.runOne(input)).rejects.toThrow('in progress');
    release(context);
    expect(await pending).toBe('READ_OBSERVED');
    await expect(f.worker.runOne({...input,storeId:id(30)})).rejects.toThrow('scope changed');
  });
});

describe('strict status outbox bridge',()=>{
  function port():jest.Mocked<NativeStatusReadOutbox> {
    return {
      enqueue:jest.fn<Promise<unknown>,Parameters<NativeStatusReadOutbox['enqueue']>>().mockResolvedValue(work(sale,false)),
      claim:jest.fn<Promise<unknown>,Parameters<NativeStatusReadOutbox['claim']>>().mockResolvedValue(work()),
      observe:jest.fn<Promise<unknown>,Parameters<NativeStatusReadOutbox['observe']>>().mockResolvedValue(true),
      defer:jest.fn<Promise<unknown>,Parameters<NativeStatusReadOutbox['defer']>>().mockResolvedValue(true),
    };
  }
  it('binds canonical scope, target and exact lease CAS arguments',async()=>{
    const native=port(),journal=createStatusReadOutbox(()=>native);
    expect(await journal.enqueue(scope,sale)).toEqual(work(sale,false));
    expect(native.enqueue).toHaveBeenCalledWith(scope.origin,id(1),id(2),id(3),'SALE_STATUS',id(4),id(5),null,null,null);
    const leased=await journal.claim(scope);
    await journal.observe(scope,leased!);
    expect(native.observe).toHaveBeenCalledWith(scope.origin,id(1),id(2),id(3),'SALE_STATUS',id(5),'a'.repeat(64),1,id(90));
  });
  it('rejects missing storage, noncanonical origins and substituted work before acknowledgement',async()=>{
    await expect(createStatusReadOutbox(()=>undefined).claim(scope)).rejects.toThrow();
    const native=port(),journal=createStatusReadOutbox(()=>native);
    await expect(journal.enqueue({...scope,origin:scope.origin+'/'},sale)).rejects.toThrow();
    expect(native.enqueue).not.toHaveBeenCalled();
    native.enqueue.mockResolvedValue({...work(sale,false),terminalId:id(400)});
    await expect(journal.enqueue(scope,sale)).rejects.toThrow('target changed');
    native.claim.mockResolvedValue(undefined);
    await expect(journal.claim(scope)).rejects.toThrow();
  });
  it('requires literal acknowledgements and rejects malformed lease/retry arguments',async()=>{
    const native=port(),journal=createStatusReadOutbox(()=>native);
    native.observe.mockResolvedValue(null);
    await expect(journal.observe(scope,work())).rejects.toThrow('unconfirmed');
    native.defer.mockResolvedValue({ok:true});
    await expect(journal.defer(scope,work(),false)).rejects.toThrow('unconfirmed');
    await expect(journal.observe(scope,work(sale,false))).rejects.toThrow('lease required');
  });
  it('rejects financial command kinds, generic bodies, inconsistent IDs and invalid lease versions',()=>{
    for(const kind of ['CHARGE','REFUND','PRINT','SYNC','CLOSE_DAY'])expect(()=>statusReadTarget({...sale,kind})).toThrow();
    expect(()=>statusReadTarget({...sale,body:{amount:100}})).toThrow();
    expect(()=>decodeStatusReadWork({...work(),intentId:id(100)})).toThrow();
    expect(()=>decodeStatusReadWork({...work(),version:2})).toThrow();
    expect(()=>decodeStatusReadWork({...work(),leaseToken:null})).toThrow();
    expect(()=>decodeStatusReadWork({...work(),caseId:id(6)})).toThrow();
  });
  it('never invokes changing digest or kind accessors at unknown-data boundaries',async()=>{
    let digestReads=0;
    const digestGetter=jest.fn(()=>++digestReads<=2?'a'.repeat(64):'not-a-digest');
    const raw=Object.defineProperty({...work()},'referenceDigest',{enumerable:true,get:digestGetter});
    expect(()=>decodeStatusReadWork(raw)).toThrow('accessors');
    expect(digestGetter).not.toHaveBeenCalled();
    let kindReads=0;
    const kindGetter=jest.fn(()=>++kindReads===1?'SALE_STATUS':'CHARGE');
    const target=Object.defineProperty({...sale},'kind',{enumerable:true,get:kindGetter});
    expect(()=>statusReadTarget(target)).toThrow();
    const native=port();
    await expect(createStatusReadOutbox(()=>native).enqueue(scope,target)).rejects.toThrow();
    expect(native.enqueue).not.toHaveBeenCalled();
    expect(kindGetter).not.toHaveBeenCalled();
    expect(()=>decodeStatusReadWork(Object.defineProperty({...work()},'kind',
      {enumerable:true,get:kindGetter}))).toThrow('accessors');
    expect(kindGetter).not.toHaveBeenCalled();
  });
  it('rejects symbol, hidden and inherited extras and keeps copied data immutable',()=>{
    for(const extra of [Symbol('extra'),'hidden']) {
      const raw=Object.defineProperty({...work()},extra,{value:true,enumerable:false});
      expect(()=>decodeStatusReadWork(raw)).toThrow();
      expect(()=>statusReadTarget(Object.defineProperty({...sale},extra,{value:true,enumerable:false}))).toThrow();
    }
    expect(()=>decodeStatusReadWork(Object.assign(Object.create({extra:true}),work()))).toThrow();
    const raw={...work()},decoded=decodeStatusReadWork(raw);
    raw.referenceDigest='not-a-digest'; raw.version=8;
    expect(decoded.referenceDigest).toBe('a'.repeat(64));
    expect(decoded.version).toBe(1);
    expect(Object.isFrozen(decoded)).toBe(true);
    expect(decodeStatusReadWork(Object.assign(Object.create(null),work()))).toEqual(work());
  });
  it('snapshots the native scope without invoking an origin accessor or admitting extra fields',async()=>{
    const native=port(),journal=createStatusReadOutbox(()=>native);
    const origin=jest.fn(()=>scope.origin);
    await expect(journal.claim(Object.defineProperty({...scope},'origin',{get:origin}))).rejects.toThrow('accessors');
    expect(origin).not.toHaveBeenCalled();
    expect(native.claim).not.toHaveBeenCalled();
    await expect(journal.claim(Object.assign({...scope},{unexpected:true}))).rejects.toThrow();
    expect(native.claim).not.toHaveBeenCalled();
  });
});
