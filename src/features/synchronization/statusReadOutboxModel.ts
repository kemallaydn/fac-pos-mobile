import {dataRecord} from '../../domain/strictSnapshot.ts';

export type StatusReadScope=Readonly<{origin:string;actorId:string;merchantId:string;storeId:string}>;
export type StatusReadTarget=
  | Readonly<{kind:'SALE_STATUS';terminalId:string;clientTransactionId:string}>
  | Readonly<{kind:'HOLD_REVIEW_STATUS';terminalId:string;clientTransactionId:string;caseId:string;requestId:string;evidenceId:string}>;
export type StatusReadWork=Readonly<{
  kind:StatusReadTarget['kind'];intentId:string;terminalId:string;clientTransactionId:string;
  caseId:string|null;requestId:string|null;evidenceId:string|null;referenceDigest:string;
  state:'READY'|'LEASED'|'OBSERVED'|'MANUAL_REVIEW';attempts:number;version:number;
  nextAttemptAt:number;leaseToken:string|null;leaseUntil:number|null;
}>;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function statusReadId(value:unknown):string {
  if(typeof value!=='string'||!UUID.test(value))throw new Error('Invalid status work identity');
  return value;
}
export function statusReadTarget(value:unknown):StatusReadTarget {
  // Select the union shape from a data descriptor, never by invoking an unknown getter.
  const descriptor=value&&typeof value==='object'?Object.getOwnPropertyDescriptor(value,'kind'):undefined;
  const kind=descriptor&&Object.prototype.hasOwnProperty.call(descriptor,'value')?descriptor.value:undefined;
  const keys=kind==='SALE_STATUS'?['kind','terminalId','clientTransactionId']:
    kind==='HOLD_REVIEW_STATUS'?['kind','terminalId','clientTransactionId','caseId','requestId','evidenceId']:null;
  if(!keys)throw new Error('Only status reads are admitted');
  const row=dataRecord(value,keys);
  if(row.kind!==kind)throw new Error('Status work kind changed');
  const common={terminalId:statusReadId(row.terminalId),clientTransactionId:statusReadId(row.clientTransactionId)};
  return kind==='SALE_STATUS'?Object.freeze({kind,...common}):Object.freeze({kind:'HOLD_REVIEW_STATUS',...common,
    caseId:statusReadId(row.caseId),requestId:statusReadId(row.requestId),evidenceId:statusReadId(row.evidenceId)});
}
export function workTarget(work:StatusReadWork):StatusReadTarget {
  return statusReadTarget(work.kind==='SALE_STATUS'?{kind:work.kind,terminalId:work.terminalId,clientTransactionId:work.clientTransactionId}:
    {kind:work.kind,terminalId:work.terminalId,clientTransactionId:work.clientTransactionId,
      caseId:work.caseId,requestId:work.requestId,evidenceId:work.evidenceId});
}
export function decodeStatusReadWork(value:unknown):StatusReadWork {
  const row=dataRecord(value,['kind','intentId','terminalId','clientTransactionId','caseId','requestId','evidenceId',
    'referenceDigest','state','attempts','version','nextAttemptAt','leaseToken','leaseUntil']);
  const target=workTarget(row as StatusReadWork);
  const intentId=statusReadId(row.intentId);
  if(intentId!==(target.kind==='SALE_STATUS'?target.clientTransactionId:target.requestId)||
      (target.kind==='SALE_STATUS'&&(row.caseId!==null||row.requestId!==null||row.evidenceId!==null))||
      typeof row.referenceDigest!=='string'||!/^[0-9a-f]{64}$/.test(row.referenceDigest))throw new Error('Status work binding changed');
  const state=row.state;
  if(!['READY','LEASED','OBSERVED','MANUAL_REVIEW'].includes(state as string)||
      !Number.isInteger(row.attempts)||Number(row.attempts)<0||Number(row.attempts)>5||
      !Number.isInteger(row.version)||Number(row.version)<0||Number(row.version)>10||
      !Number.isSafeInteger(row.nextAttemptAt)||Number(row.nextAttemptAt)<0||Number(row.nextAttemptAt)>8_640_000_000_000_000)
    throw new Error('Invalid status work state');
  const attempts=Number(row.attempts),version=Number(row.version);
  if(state==='LEASED') {
    statusReadId(row.leaseToken);
    if(attempts===0||version!==attempts*2-1||!Number.isSafeInteger(row.leaseUntil)||
        Number(row.leaseUntil)<=Number(row.nextAttemptAt)||Number(row.leaseUntil)>8_640_000_000_000_000)
      throw new Error('Invalid status work lease');
  }else if(row.leaseToken!==null||row.leaseUntil!==null||version!==attempts*2||
      (state==='READY'&&attempts>=5)||(state!=='READY'&&attempts===0))throw new Error('Invalid status work completion');
  return Object.freeze({...row}) as StatusReadWork;
}
export function requireStatusReadLease(value:unknown):StatusReadWork {
  const work=decodeStatusReadWork(value);
  if(work.state!=='LEASED')throw new Error('Status work lease required');
  return work;
}
