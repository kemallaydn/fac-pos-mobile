/**
 * POS-INT-003/004. Only shipped read-only FAC POS backend HTTP endpoints.
 * Contract: fac-pos-backend/src/main/resources/contracts/openapi/fac-pos-v1.yaml
 * No sale/payment/provider endpoint is available; never fabricate one.
 */
export type SystemPing = Readonly<{status: 'UP'}>;
export type CurrentPosUser = Readonly<{id: string; displayName: string}>;

/**
 * Read-only server-authorized merchant/store selections.
 * This is NOT terminal activation, permission to charge or payment readiness.
 */
export type PosMerchantRole = 'OWNER' | 'MANAGER' | 'CASHIER' | 'AUDITOR';
export type AuthorizedPosStore = Readonly<{id: string; code: string; name: string}>;
export type AuthorizedPosMerchant = Readonly<{
  id: string;
  name: string;
  role: PosMerchantRole;
  stores: readonly AuthorizedPosStore[];
}>;
export type CurrentPosContext = Readonly<{
  userId: string;
  merchants: readonly AuthorizedPosMerchant[];
}>;

export type PosApiFailureKind =
  | 'CONFIGURATION'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'HTTP_ERROR'
  | 'NETWORK_UNAVAILABLE'
  | 'TIMEOUT'
  | 'INVALID_RESPONSE';

export class PosApiFailure extends Error {
  readonly name = 'PosApiFailure';
  readonly kind: PosApiFailureKind;
  readonly status?: number;
  constructor(kind: PosApiFailureKind, status?: number) {
    super(kind);
    this.kind = kind;
    this.status = status;
  }
}

export type HttpResponse = Readonly<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;
export type HttpTransport = (
  url: string,
  init: {
    method: 'GET';
    headers: Record<string, string>;
    redirect: 'error';
    signal: AbortSignal;
  },
) => Promise<HttpResponse>;

export type PosApiOptions = Readonly<{
  baseUrl: string;
  transport?: HttpTransport;
  timeoutMs?: number;
  /** HTTP is permitted only for explicit loopback development. Never for a LAN/POS server. */
  allowHttpLoopback?: boolean;
}>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
const POS_ROLES = new Set(['OWNER', 'MANAGER', 'CASHIER', 'AUDITOR']);

function verifiedAccessToken(value: string): string {
  if (typeof value !== 'string' || !value.trim() || /[\r\n]/.test(value)) {
    throw new PosApiFailure('CONFIGURATION');
  }
  return value;
}

function validText(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && !!value.trim() && value.length <= maxLength;
}

/** Fail closed on malformed or unexpected server scope fields. */
function decodePosContext(value: unknown): CurrentPosContext {
  if (!strictObject(value, ['userId', 'merchants']) ||
      typeof value.userId !== 'string' || !UUID.test(value.userId) ||
      !Array.isArray(value.merchants)) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }

  const seenMerchants = new Set<string>();
  const merchants: AuthorizedPosMerchant[] = value.merchants.map((entry: unknown) => {
    if (!strictObject(entry, ['id', 'name', 'role', 'stores']) ||
        typeof entry.id !== 'string' || !UUID.test(entry.id) ||
        !validText(entry.name, 200) ||
        typeof entry.role !== 'string' || !POS_ROLES.has(entry.role) ||
        !Array.isArray(entry.stores) || seenMerchants.has(entry.id.toLowerCase())) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    seenMerchants.add(entry.id.toLowerCase());
    const seenStores = new Set<string>();
    const stores: AuthorizedPosStore[] = entry.stores.map((store: unknown) => {
      if (!strictObject(store, ['id', 'code', 'name']) ||
          typeof store.id !== 'string' || !UUID.test(store.id) ||
          !validText(store.code, 40) || !validText(store.name, 200) ||
          seenStores.has(store.id.toLowerCase())) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      seenStores.add(store.id.toLowerCase());
      return {id: store.id, code: store.code, name: store.name};
    });
    return {id: entry.id, name: entry.name, role: entry.role as PosMerchantRole, stores};
  });
  return {userId: value.userId, merchants};
}

function validatedBaseUrl(input: string, allowHttpLoopback: boolean): string {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new PosApiFailure('CONFIGURATION');
  }
  const secure = url.protocol === 'https:';
  const local = url.protocol === 'http:' && allowHttpLoopback && LOOPBACK.has(url.hostname);
  if ((!secure && !local) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) {
    throw new PosApiFailure('CONFIGURATION');
  }
  return url.origin;
}

function strictObject(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(k => Object.prototype.hasOwnProperty.call(value, k));
}

export function createPosApiClient(options: PosApiOptions) {
  const origin = validatedBaseUrl(options.baseUrl, options.allowHttpLoopback === true);
  const timeoutMs = options.timeoutMs ?? 10000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 60000) {
    throw new PosApiFailure('CONFIGURATION');
  }
  const transport: HttpTransport = options.transport ?? fetch;

  async function get(path: '/api/v1/system/ping' | '/api/v1/auth/me' | '/api/v1/auth/context', token?: string): Promise<unknown> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const headers: Record<string, string> = {Accept: 'application/json'};
    if (token !== undefined) headers.Authorization = 'Bearer ' + token;
    try {
      let response: HttpResponse;
      try {
        response = await transport(origin + path, {
          method: 'GET', headers, redirect: 'error', signal: controller.signal,
        });
      } catch {
        throw new PosApiFailure(controller.signal.aborted ? 'TIMEOUT' : 'NETWORK_UNAVAILABLE');
      }
      if (response.status === 401) throw new PosApiFailure('UNAUTHORIZED', 401);
      if (response.status === 403) throw new PosApiFailure('FORBIDDEN', 403);
      if (!response.ok || response.status !== 200) throw new PosApiFailure('HTTP_ERROR', response.status);
      try {
        return await response.json();
      } catch {
        throw new PosApiFailure(controller.signal.aborted ? 'TIMEOUT' : 'INVALID_RESPONSE');
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  return Object.freeze({
    async ping(): Promise<SystemPing> {
      const value = await get('/api/v1/system/ping');
      if (!strictObject(value, ['status']) || value.status !== 'UP') {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return {status: 'UP'};
    },
    async me(accessToken: string): Promise<CurrentPosUser> {
      const value = await get('/api/v1/auth/me', verifiedAccessToken(accessToken));
      if (!strictObject(value, ['id', 'displayName']) ||
          typeof value.id !== 'string' || !UUID.test(value.id) ||
          typeof value.displayName !== 'string' || !value.displayName.trim() ||
          value.displayName.length > 160) {
        throw new PosApiFailure('INVALID_RESPONSE');
      }
      return {id: value.id, displayName: value.displayName};
    },
    /**
     * Read-only context after identity-login has already established a session.
     * Does not obtain tokens or unlock a terminal or financial UI.
     */
    async context(accessToken: string): Promise<CurrentPosContext> {
      const value = await get('/api/v1/auth/context', verifiedAccessToken(accessToken));
      return decodePosContext(value);
    },
  });
}
