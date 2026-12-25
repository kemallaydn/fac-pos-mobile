export type DemoBenefitKind='GIFT'|'POINTS'|'CREDIT';
export type DemoBenefit=Readonly<{kind:DemoBenefitKind;label:string;availableUnits:number}>;
export type DemoBenefitAdapter=Readonly<{lookup(kind:DemoBenefitKind,code:string):DemoBenefit|null}>;
const FIXTURES:Readonly<Record<DemoBenefitKind,DemoBenefit>>={
 GIFT:{kind:'GIFT',label:'Örnek hediye kartı',availableUnits:100},
 POINTS:{kind:'POINTS',label:'Örnek puan hesabı',availableUnits:250},
 CREDIT:{kind:'CREDIT',label:'Örnek kredi hesabı',availableUnits:50},
};
/** In-memory fixed examples only; no real credentials, money, provider or mutation. */
export const demoBenefitAdapter:DemoBenefitAdapter=Object.freeze({
 lookup(kind,code){return code==='DEMO-'+kind+'-001'?FIXTURES[kind]:null;},
});
export function previewDemoBenefit(record:DemoBenefit|null,units:number|null,scenario:'EXAMPLE_OK'|'EXAMPLE_DECLINED'|'EXAMPLE_UNKNOWN'|null){
 if(!record||units===null||!Number.isSafeInteger(units)||units<1||units>record.availableUnits||scenario===null)return null;
 return {kind:record.kind,units,scenario};
}
