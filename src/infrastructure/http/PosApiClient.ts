/**
 * POS-INT-003/004, POS-MOB-004B. Admitted FAC POS backend HTTP routes.
 * Contract: fac-pos-backend/src/main/resources/contracts/openapi/fac-pos-v1.yaml
 * No sale/payment/provider endpoint is available; never fabricate one.
 */
export type SystemPing = Readonly<{status: 'UP'}>;
export type PosPasswordSession = Readonly<{
  accessToken: string;
  accessTokenExpiresAt: string;
  user: CurrentPosUser;
}>;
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

/** Identity only: the PMS response contains no verified price or tax. */
export type CatalogIdentityItem = Readonly<{
  barcode: string;
  stockCode: string;
  description: string;
}>;
export type CatalogIdentityResult = Readonly<{
  status: 'FOUND' | 'NOT_FOUND' | 'UNKNOWN';
  item: CatalogIdentityItem | null;
}>;
export type CatalogLookupQuery = Readonly<{
  accessToken: string;
  merchantId: string;
  storeId: string;
  terminalId: string;
  barcode: string;
}>;
/** Eligible terminal identifiers only. Not proof of device possession or financial authority. */
export type EligiblePosTerminal = Readonly<{id: string; code: string}>;
export type EligiblePosTerminalsResponse = Readonly<{
  terminals: readonly EligiblePosTerminal[];
}>;
export type EligiblePosTerminalQuery = Readonly<{
  accessToken: string;
  merchantId: string;
  storeId: string;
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
    method: 'GET' | 'POST';
    headers: Record<string, string>;
    redirect: 'error';
    signal: AbortSignal;
    body?: string;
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
const BARCODE = /^[A-Za-z0-9._-]{1,64}$/;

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

/** Never turn UNKNOWN or NOT_FOUND into a zero-priced cart item. */
function decodeCatalogIdentity(value: unknown): CatalogIdentityResult {
  if (!strictObject(value, ['status', 'item']) ||
      (value.status !== 'FOUND' && value.status !== 'NOT_FOUND' && value.status !== 'UNKNOWN')) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  if (value.status !== 'FOUND') {
    if (value.item !== null) throw new PosApiFailure('INVALID_RESPONSE');
    return {status: value.status, item: null};
  }
  if (!strictObject(value.item, ['barcode', 'stockCode', 'description']) ||
      typeof value.item.barcode !== 'string' || !BARCODE.test(value.item.barcode) ||
      !validText(value.item.stockCode, 100) ||
      !validText(value.item.description, 300)) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  return {
    status: 'FOUND',
    item: {
      barcode: value.item.barcode,
      stockCode: value.item.stockCode,
      description: value.item.description,
    },
  };
}

/** Refuse forged/ambiguous terminal choices or unexpected credentials. */
function decodeEligibleTerminals(value: unknown): EligiblePosTerminalsResponse {
  if (!strictObject(value, ['terminals']) ||
      !Array.isArray(value.terminals) || value.terminals.length > 100) {
    throw new PosApiFailure('INVALID_RESPONSE');
  }
  const ids = new Set<string>();
  const codes = new Set<string>();
  const terminals: EligiblePosTerminal[] = value.terminals.map((terminal: unknown) => {
    if (!strictObject(terminal, ['id', 'code']) ||
        typeof terminal.id !== 'string' || !UUID.test(terminal.id) ||
        !validText(terminal.code, 40) ||
        ids.has(terminal.id.toLowerCase()) || codes.has(terminal.code)) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    ids.add(terminal.id.toLowerCase());
    codes.add(terminal.code);
    return {id: terminal.id, code: terminal.code};
  });
  return {terminals};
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

  type GetPath = '/api/v1/system/ping' | '/api/v1/auth/me' | '/api/v1/auth/context' |
    '/api/v1/catalog/items/lookup' | '/api/v1/terminals/eligible';
  type PostPath = '/api/v1/auth/password-login' | '/api/v1/auth/logout';

  async function request(
    path: GetPath | PostPath, method: 'GET' | 'POST',
    token?: string, payload?: Readonly<Record<string, string>>,
    expectedStatus: 200 | 204 = 200,
    query = '',
  ): Promise<unknown> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const headers: Record<string, string> = {Accept: 'application/json'};
    if (token !== undefined) headers.Authorization = 'Bearer ' + verifiedAccessToken(token);
    if (payload !== undefined) headers['Content-Type'] = 'application/json';
    try {
      let response: HttpResponse;
      try {
        response = await transport(origin + path + query, {
          method, headers, redirect: 'error', signal: controller.signal,
          ...(payload === undefined ? {} : {body: JSON.stringify(payload)}),
        });
      } catch {
        throw new PosApiFailure(controller.signal.aborted ? 'TIMEOUT' : 'NETWORK_UNAVAILABLE');
      }
      if (response.status === 401) throw new PosApiFailure('UNAUTHORIZED', 401);
      if (response.status === 403) throw new PosApiFailure('FORBIDDEN', 403);
      if (!response.ok || response.status !== expectedStatus) {
        throw new PosApiFailure('HTTP_ERROR', response.status);
      }
      if (expectedStatus === 204) return undefined;
      try {
        const result = await response.json();
        if (controller.signal.aborted) throw new PosApiFailure('TIMEOUT');
        return result;
      } catch (error) {
        if (error instanceof PosApiFailure) throw error;
        throw new PosApiFailure(controller.signal.aborted ? 'TIMEOUT' : 'INVALID_RESPONSE');
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  function get(path: GetPath, token?: string): Promise<unknown> {
    return request(path, 'GET', token);
  }

  function validPasswordRequest(email: string, password: string): boolean {
    return typeof email === 'string' && email.length <= 254 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
      typeof password === 'string' && password.length > 0 && password.length <= 256;
  }

  function decodePasswordSession(value: unknown): PosPasswordSession {
    if (!strictObject(value, ['accessToken', 'accessTokenExpiresAt', 'user']) ||
        typeof value.accessToken !== 'string' || !value.accessToken.trim() ||
        value.accessToken.length > 8192 || /[\s]/.test(value.accessToken) ||
        typeof value.accessTokenExpiresAt !== 'string' ||
        !Number.isFinite(Date.parse(value.accessTokenExpiresAt)) ||
        Date.parse(value.accessTokenExpiresAt) <= Date.now() ||
        !strictObject(value.user, ['id', 'displayName']) ||
        typeof value.user.id !== 'string' || !UUID.test(value.user.id) ||
        !validText(value.user.displayName, 160)) {
      throw new PosApiFailure('INVALID_RESPONSE');
    }
    return {
      accessToken: value.accessToken,
      accessTokenExpiresAt: value.accessTokenExpiresAt,
      user: {id: value.user.id, displayName: value.user.displayName},
    };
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
    /** Only currently scoped and trusted terminal IDs. Fresh lookup still rechecks trust. */
    async eligibleTerminals(input: EligiblePosTerminalQuery): Promise<EligiblePosTerminalsResponse> {
      if (!input || !UUID.test(input.merchantId) || !UUID.test(input.storeId)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId);
      const result = await request('/api/v1/terminals/eligible', 'GET',
        verifiedAccessToken(input.accessToken), undefined, 200, query);
      return decodeEligibleTerminals(result);
    },
    /** Read-only product identity; requires server-authorized activated terminal. */
    async lookupCatalog(input: CatalogLookupQuery): Promise<CatalogIdentityResult> {
      if (!input || !UUID.test(input.merchantId) || !UUID.test(input.storeId) ||
          !UUID.test(input.terminalId) || !BARCODE.test(input.barcode)) {
        throw new PosApiFailure('CONFIGURATION');
      }
      const query = '?merchantId=' + encodeURIComponent(input.merchantId) +
        '&storeId=' + encodeURIComponent(input.storeId) +
        '&terminalId=' + encodeURIComponent(input.terminalId) +
        '&barcode=' + encodeURIComponent(input.barcode);
      const value = await request('/api/v1/catalog/items/lookup', 'GET',
        verifiedAccessToken(input.accessToken), undefined, 200, query);
      return decodeCatalogIdentity(value);
    },
    /** Staging only: pre-provisioned, verified email account. No refresh token. */
    async passwordLogin(email: string, password: string): Promise<PosPasswordSession> {
      if (!validPasswordRequest(email, password)) throw new PosApiFailure('CONFIGURATION');
      const value = await request('/api/v1/auth/password-login', 'POST', undefined,
        {email, password});
      return decodePasswordSession(value);
    },
    /** Explicit server logout; caller must clear volatile memory even on network failure. */
    async logout(accessToken: string): Promise<void> {
      await request('/api/v1/auth/logout', 'POST', verifiedAccessToken(accessToken),
        undefined, 204);
    },
  });
}
