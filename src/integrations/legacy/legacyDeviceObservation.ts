/** Sanitized status projections only. These patterns are never provider attestation. */
export type LegacyObservationProtocol=
  'PAYMENT_START'|'PAYMENT_STATUS'|'TMS'|'TECHPOS_SALE'|'PROFILO_SALE'|'SOFTPOS_SALE';
export type LegacySignal='ACKNOWLEDGED'|'SUCCESS_PATTERN'|'REJECTED_PATTERN'|'PENDING_PATTERN'|'UNKNOWN';
export type LegacyObservationReason='OBSERVED_PATTERN'|'TRANSPORT_UNCERTAIN'|'MALFORMED'|
  'UNRECOGNIZED'|'AMOUNT_UNVERIFIED'|'AMOUNT_MISMATCH'|'CONFLICTING_FIELDS';
export type LegacyObservation=Readonly<{
  protocol:LegacyObservationProtocol|'UNSUPPORTED';
  signal:LegacySignal;
  reason:LegacyObservationReason;
  financialAuthority:'NONE';
  disposition:'HOLD';
  retryAllowed:false;
}>;
export type LegacyReply=Readonly<{kind:'RESPONSE';body:unknown}>|
  Readonly<{kind:'TIMEOUT'|'DISCONNECTED'|'UNAVAILABLE'}>;

type Row=Record<string,unknown>;
const PROTOCOLS:readonly string[]=['PAYMENT_START','PAYMENT_STATUS','TMS','TECHPOS_SALE','PROFILO_SALE','SOFTPOS_SALE'];
const MAX_MINOR=9_223_372_036_854_775_807n;
function row(value:unknown):value is Row{
  return !!value&&typeof value==='object'&&!Array.isArray(value)&&
    (Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
}
function shape(value:unknown,required:readonly string[],optional:readonly string[]=[]):value is Row{
  if(!row(value))return false;
  return required.every(key=>Object.prototype.hasOwnProperty.call(value,key))&&
    Reflect.ownKeys(value).every(key=>typeof key==='string'&&(required.includes(key)||optional.includes(key)))&&
    Object.getOwnPropertyNames(value).every(key=>Object.prototype.hasOwnProperty.call(
      Object.getOwnPropertyDescriptor(value,key),'value'));
}
function minor(value:unknown):bigint|null{
  if(typeof value==='number'){
    if(!Number.isSafeInteger(value)||value<=0)return null;
    return BigInt(value);
  }
  if(typeof value!=='string'||!(/^[1-9][0-9]{0,18}$/).test(value))return null;
  const result=BigInt(value);return result<=MAX_MINOR?result:null;
}
function hundredths(value:unknown):bigint|null{
  // Legacy SoftPos multiplies a major-unit string by 100. No floating-point coercion here.
  if(typeof value!=='string'||!(/^(0|[1-9][0-9]{0,16})\.[0-9]{2}$/).test(value))return null;
  const [whole,fraction]=value.split('.');
  const result=BigInt(whole)*100n+BigInt(fraction);
  return result>0n&&result<=MAX_MINOR?result:null;
}
function amountProblem(actual:unknown,expected:unknown,major=false):LegacyObservationReason|null{
  const expectedMinor=minor(expected),actualMinor=major?hundredths(actual):minor(actual);
  if(expectedMinor===null||actualMinor===null)return 'AMOUNT_UNVERIFIED';
  return expectedMinor===actualMinor?null:'AMOUNT_MISMATCH';
}

/**
 * Pure migration characterization. UUIDs, bridge completion, booleans and codes do
 * not authorize money movement. Reject unsupported projection fields, never echo payloads.
 * expectedMinor is a comparison bound, not proof of price/currency or payment authority.
 */
export function characterizeLegacyObservation(protocol:LegacyObservationProtocol,
  reply:LegacyReply,expectedMinor?:string):LegacyObservation{
  const safeProtocol=PROTOCOLS.includes(protocol)?protocol:'UNSUPPORTED';
  const observation=(signal:LegacySignal,reason:LegacyObservationReason):LegacyObservation=>
    Object.freeze({protocol:safeProtocol,signal,reason,financialAuthority:'NONE',disposition:'HOLD',retryAllowed:false});
  const unknown=(reason:LegacyObservationReason)=>observation('UNKNOWN',reason);
  const found=(signal:LegacySignal)=>observation(signal,'OBSERVED_PATTERN');
  if(!PROTOCOLS.includes(protocol))return unknown('MALFORMED');
  try{
    if(!row(reply))return unknown('MALFORMED');
    if(reply.kind!=='RESPONSE')return shape(reply,['kind'])&&
      ['TIMEOUT','DISCONNECTED','UNAVAILABLE'].includes(reply.kind)?unknown('TRANSPORT_UNCERTAIN'):unknown('MALFORMED');
    if(!shape(reply,['kind','body']))return unknown('MALFORMED');
    const body=reply.body;
    if(protocol==='PAYMENT_START'){
      if(!shape(body,['responseHeader'])||!shape(body.responseHeader,['responseStatus'])||
          !shape(body.responseHeader.responseStatus,['successful']))return unknown('MALFORMED');
      const successful=body.responseHeader.responseStatus.successful;
      // Backend PAYMENT_START SUCCESS is only the start request's acknowledgement.
      return successful===true?found('ACKNOWLEDGED'):successful===false?found('REJECTED_PATTERN'):unknown('MALFORMED');
    }
    if(protocol==='PAYMENT_STATUS'){
      if(!shape(body,['processStatus'],['responseHeader']))return unknown('MALFORMED');
      if(body.responseHeader!==undefined){
        if(!shape(body.responseHeader,['responseStatus'])||
            !shape(body.responseHeader.responseStatus,['successful'])||
            typeof body.responseHeader.responseStatus.successful!=='boolean')return unknown('MALFORMED');
        if(body.responseHeader.responseStatus.successful!==true)return unknown('CONFLICTING_FIELDS');
      }
      if(body.processStatus==='SUCCESSFUL')return found('SUCCESS_PATTERN');
      if(body.processStatus==='FAILED')return found('REJECTED_PATTERN');
      if(body.processStatus==='PENDING')return found('PENDING_PATTERN');
      return unknown('UNRECOGNIZED');
    }
    if(protocol==='TMS'){
      if(!shape(body,['responseHeader'])||!shape(body.responseHeader,['status'])||
          !shape(body.responseHeader.status,['code'],['successful','description']))return unknown('MALFORMED');
      const status=body.responseHeader.status;
      if(status.description!==undefined&&typeof status.description!=='string')return unknown('MALFORMED');
      if(status.successful!==undefined&&status.successful!==true)return unknown('CONFLICTING_FIELDS');
      // Never synthesize success from description text, including the legacy literal "null" code.
      return status.code==='TMS_0000'||status.code==='TMS-0000'?found('SUCCESS_PATTERN'):unknown('UNRECOGNIZED');
    }
    if(protocol==='TECHPOS_SALE'){
      if(!shape(body,['respcode','amount']))return unknown('MALFORMED');
      if(body.respcode!=='00'&&body.respcode!=='Y1'&&body.respcode!=='Y3')return unknown('UNRECOGNIZED');
      const problem=amountProblem(body.amount,expectedMinor);
      return problem?unknown(problem):found('SUCCESS_PATTERN');
    }
    if(protocol==='PROFILO_SALE'){
      if(!shape(body,['resultCode','isPaymentDone','amount'],['bankErrorCode']))return unknown('MALFORMED');
      if(typeof body.resultCode!=='number'||!Number.isSafeInteger(body.resultCode)||
          typeof body.isPaymentDone!=='boolean')return unknown('MALFORMED');
      if(body.resultCode!==0||body.isPaymentDone!==true)return unknown('UNRECOGNIZED');
      if(body.bankErrorCode!==undefined&&body.bankErrorCode!=='00')return unknown('CONFLICTING_FIELDS');
      const problem=amountProblem(body.amount,expectedMinor);
      return problem?unknown(problem):found('SUCCESS_PATTERN');
    }
    if(!shape(body,['transactionStatus','posDetailedInfo'],['errorCode'])||
        !shape(body.posDetailedInfo,['amount'],['respCode'])||
        typeof body.transactionStatus!=='boolean')return unknown('MALFORMED');
    if(body.transactionStatus!==true)return unknown('UNRECOGNIZED');
    if((body.errorCode!==undefined&&body.errorCode!=='')||
        (body.posDetailedInfo.respCode!==undefined&&body.posDetailedInfo.respCode!=='00'))
      return unknown('CONFLICTING_FIELDS');
    const problem=amountProblem(body.posDetailedInfo.amount,expectedMinor,true);
    return problem?unknown(problem):found('SUCCESS_PATTERN');
  }catch{
    // Getter/proxy failures and foreign objects have no semantic payment meaning.
    return unknown('MALFORMED');
  }
}
