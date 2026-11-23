import type {CatalogIdentityItem} from '../../infrastructure/http/PosApiClient.ts';
import {MAX_BARCODE_BATCH_SCANS} from './barcodeBatchModel.ts';
import {
  addCatalogItem,
  changeCatalogQuantity,
  type CatalogDraftLine,
} from './catalogDraftModel.ts';

/**
 * One-step undo for volatile, nonmonetary product-identity edits.
 *
 * Do not store payment data. Do not preserve history across scope changes,
 * deliberate whole-basket clearing or server draft restoration.
 */
export type BasketHistoryState = Readonly<{
  lines: readonly CatalogDraftLine[];
  previous: readonly CatalogDraftLine[] | null;
}>;

export type BasketHistoryAction =
  | Readonly<{type: 'add'; item: CatalogIdentityItem}>
  | Readonly<{type: 'batch-add'; items: readonly CatalogIdentityItem[]}>
  | Readonly<{type: 'quantity'; barcode: string; quantity: number}>
  | Readonly<{type: 'undo'}>
  | Readonly<{type: 'clear'}>
  | Readonly<{type: 'reset'}>
  | Readonly<{type: 'restore'; lines: readonly CatalogDraftLine[]}>;

export const initialBasketHistory: BasketHistoryState = {
  lines: [],
  previous: null,
};

function copyIdentityLines(lines: readonly CatalogDraftLine[]): CatalogDraftLine[] {
  // Drop unexpected server/local fields, including anything resembling money.
  return lines.map(({barcode, stockCode, description, quantity}) => ({
    barcode, stockCode, description, quantity,
  }));
}

export function basketHistoryReducer(
  state: BasketHistoryState,
  action: BasketHistoryAction,
): BasketHistoryState {
  switch (action.type) {
    case 'add':
      return {
        lines: addCatalogItem(state.lines, action.item),
        previous: copyIdentityLines(state.lines),
      };
    case 'batch-add': {
      if (!Array.isArray(action.items) || action.items.length < 1 ||
          action.items.length > MAX_BARCODE_BATCH_SCANS) {
        throw new Error('INVALID_BARCODE_BATCH');
      }
      // Validate and apply ALL verified identities before any reducer state
      // changes. Failures cannot partially append any product.
      let updated = copyIdentityLines(state.lines);
      for (const item of action.items) updated = addCatalogItem(updated, item);
      return {lines: updated, previous: copyIdentityLines(state.lines)};
    }
    case 'quantity': {
      const line = state.lines.find(item => item.barcode === action.barcode);
      if (line && line.quantity === action.quantity) return state;
      return {
        lines: changeCatalogQuantity(state.lines, action.barcode, action.quantity),
        previous: copyIdentityLines(state.lines),
      };
    }
    case 'undo':
      if (state.previous === null) return state;
      return {lines: copyIdentityLines(state.previous), previous: null};
    case 'restore':
      // A remote restore must never be undone into a prior terminal/session.
      return {lines: copyIdentityLines(action.lines), previous: null};
    case 'clear':
    case 'reset':
      // Terminal/merchant switch and deliberate clear MUST revoke history.
      return {lines: [], previous: null};
  }
}
