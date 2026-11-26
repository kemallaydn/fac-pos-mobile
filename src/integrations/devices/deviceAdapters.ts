import {characterizeLegacyObservation,type LegacyObservation,type LegacyReply,
  type LegacyObservationProtocol} from '../legacy/legacyDeviceObservation.ts';

export type DeviceVendor='TECHPOS'|'PROFILO'|'SOFTPOS';
export type DeviceCapability='PAYMENT_STATUS_QUERY'|'RECEIPT_STATUS_QUERY'|'PRINT_RECEIPT';
export type DeviceScope=Readonly<{
  origin:string;actorId:string;merchantId:string;storeId:string;terminalId:string;clientTransactionId:string;
}>;
export type DeviceInquiry=Readonly<{scope:DeviceScope;bindingId:string}>;
export type ReceiptInquiry=Readonly<{scope:DeviceScope;receiptId:string}>;
export type ReceiptPrintRequest=Readonly<{scope:DeviceScope;receiptId:string;printRequestId:string}>;
export type UnavailableDeviceOperation=Readonly<{
  kind:'UNAVAILABLE';reason:'CERTIFIED_ADAPTER_NOT_INSTALLED';disposition:'HOLD';retryAllowed:false;
}>;
export type DeviceInquiryResult=UnavailableDeviceOperation|LegacyObservation;
export interface PaymentStatusQueryPort{
  queryExistingPayment(request:DeviceInquiry):Promise<DeviceInquiryResult>;
}
export interface ReceiptStatusQueryPort{
  queryExistingReceipt(request:ReceiptInquiry):Promise<UnavailableDeviceOperation>;
}
export interface ReceiptPrintPort{
  printOnce(request:ReceiptPrintRequest):Promise<UnavailableDeviceOperation>;
}
export type UnavailableCapability=Readonly<{
  capability:DeviceCapability;availability:'UNAVAILABLE';
  blockers:readonly ['SDK_LICENSE_AND_VERSION','ANDROID_ABI_AND_RN_COMPATIBILITY',
    'AUTHENTICATED_PROVIDER_BINDING','STATUS_AND_RECEIPT_CONTRACT','DEVICE_ACCEPTANCE'];
}>;
export type DeviceAdapterBoundary=Readonly<{
  vendor:DeviceVendor;
  capabilities:readonly UnavailableCapability[];
  paymentStatus:PaymentStatusQueryPort;
  receiptStatus:ReceiptStatusQueryPort;
  receiptPrint:ReceiptPrintPort;
  characterize:(reply:LegacyReply,expectedMinor?:string)=>LegacyObservation;
}>;

const BLOCKERS=Object.freeze(['SDK_LICENSE_AND_VERSION','ANDROID_ABI_AND_RN_COMPATIBILITY',
  'AUTHENTICATED_PROVIDER_BINDING','STATUS_AND_RECEIPT_CONTRACT','DEVICE_ACCEPTANCE'] as const);
const UNAVAILABLE:UnavailableDeviceOperation=Object.freeze({kind:'UNAVAILABLE',
  reason:'CERTIFIED_ADAPTER_NOT_INSTALLED',disposition:'HOLD',retryAllowed:false});
const protocols:Readonly<Record<DeviceVendor,LegacyObservationProtocol>>=Object.freeze({
  TECHPOS:'TECHPOS_SALE',PROFILO:'PROFILO_SALE',SOFTPOS:'SOFTPOS_SALE',
});

/**
 * Runtime foundation: no SDK, NativeModules lookup, network request or registration
 * switch exists here. A boolean/UUID cannot activate payment or printer capabilities.
 * Real ports require a separately reviewed implementation and verified device/backend binding.
 */
export function createUnavailableDeviceAdapter(vendor:DeviceVendor):DeviceAdapterBoundary{
  if(typeof vendor!=='string'||!Object.prototype.hasOwnProperty.call(protocols,vendor))
    throw new Error('Unsupported device adapter');
  const capabilities:readonly UnavailableCapability[]=Object.freeze(
    (['PAYMENT_STATUS_QUERY','RECEIPT_STATUS_QUERY','PRINT_RECEIPT'] as const).map(capability=>
      Object.freeze({capability,availability:'UNAVAILABLE' as const,blockers:BLOCKERS})));
  return Object.freeze({vendor,capabilities,
    paymentStatus:Object.freeze({queryExistingPayment:async()=>UNAVAILABLE}),
    receiptStatus:Object.freeze({queryExistingReceipt:async()=>UNAVAILABLE}),
    receiptPrint:Object.freeze({printOnce:async()=>UNAVAILABLE}),
    characterize:(reply:LegacyReply,expectedMinor?:string)=>
      characterizeLegacyObservation(protocols[vendor],reply,expectedMinor),
  });
}
