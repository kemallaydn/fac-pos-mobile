import type {IdentityDraftSnapshot} from '../../infrastructure/http/PosApiClient';
import type {CatalogDraftLine} from '../catalog/catalogDraftModel';

/** Last explicit scoped identity operation, never a sale or current price assertion. */
export type CashierDraftEvidence = Readonly<{kind:'CHECKING'|'UNVERIFIED'}> |
  Readonly<{kind:'ACKNOWLEDGED';shortId:string;version:number;fingerprint:string}>;

export function draftLineFingerprint(lines:readonly CatalogDraftLine[]):string {
  return JSON.stringify(lines.map(({barcode,stockCode,description,quantity})=>[barcode,stockCode,description,quantity]));
}

/** Call only after typed server acknowledgement and current scope validation. */
export function acknowledgedCashierDraft(snapshot:IdentityDraftSnapshot):CashierDraftEvidence {
  return {kind:'ACKNOWLEDGED',shortId:snapshot.draftId.slice(0,8),version:snapshot.version,
    fingerprint:draftLineFingerprint(snapshot.items)};
}
