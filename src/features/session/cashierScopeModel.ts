import type {PosMerchantRole} from '../../infrastructure/http/PosApiClient.ts';
import {
  sessionHasValidScope,
  type PosSessionSnapshot,
  type PosStoreSelection,
} from './posSessionModel.ts';

/**
 * Read-only UI projection of session scope. Merchant/store identity is read
 * from the server-verified context, never from a local display-name selection.
 * A valid login/store choice is NOT terminal, sale or payment authorization.
 */
export type CashierScopePresentation = Readonly<{
  status: 'SIGNED_OUT' | 'STORE_REQUIRED' | 'STORE_SELECTED';
  headline: string;
  cashier: string | null;
  merchantStore: string | null;
  role: string | null;
  terminal: string;
}>;

const TERMINAL_UNVERIFIED = 'Terminal doğrulanmadı · ödeme kapalı';
const ROLE_LABELS: Readonly<Record<PosMerchantRole, string>> = {
  OWNER: 'İşletme sahibi',
  MANAGER: 'Yönetici',
  CASHIER: 'Kasiyer',
  AUDITOR: 'Denetçi',
};

function safeLabel(value: string, fallback: string): string {
  const label = typeof value === 'string' ? value.trim() : '';
  return label ? label.slice(0, 72) : fallback;
}

export function describeCashierScope(
  session: PosSessionSnapshot | null,
  selection: PosStoreSelection | null,
  now: number = Date.now(),
): CashierScopePresentation {
  if (!session || !sessionHasValidScope(session, now)) {
    return {
      status: 'SIGNED_OUT',
      headline: 'Oturum kapalı',
      cashier: null,
      merchantStore: null,
      role: null,
      terminal: TERMINAL_UNVERIFIED,
    };
  }
  // Deliberately no operator/store names until this selection is found
  // in the authenticated context. A stale/forged local selection is not proof.
  const merchant = selection
    ? session.context.merchants.find(item => item.id === selection.merchantId)
    : undefined;
  const store = merchant?.stores.find(item => item.id === selection?.storeId);
  if (!merchant || !store) {
    return {
      status: 'STORE_REQUIRED',
      headline: 'Oturum açık · mağaza seçilmedi',
      cashier: null,
      merchantStore: null,
      role: null,
      terminal: TERMINAL_UNVERIFIED,
    };
  }
  return {
    status: 'STORE_SELECTED',
    headline: 'Mağaza seçildi · terminal yetkisi doğrulanmadı',
    cashier: 'Kasiyer: ' + safeLabel(session.user.displayName, 'Ad belirtilmedi'),
    merchantStore: 'Mağaza: ' +
      safeLabel(merchant.name, 'İşletme') + ' / ' +
      safeLabel(store.name, 'Mağaza') + ' (' + safeLabel(store.code, 'Kod yok') + ')',
    role: 'Rol: ' + (ROLE_LABELS[merchant.role] ?? 'Belirsiz'),
    terminal: TERMINAL_UNVERIFIED,
  };
}
