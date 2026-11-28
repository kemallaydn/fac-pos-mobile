/* eslint-env es2022, node */
import {createPosApiClient} from '../src/infrastructure/http/PosApiClient.ts';

/** Opt-in transport smoke only. Never creates/retries a HOLD request or financial operation. */
async function main() {
  if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') throw new Error('configuration');
  const required = name => {
    const value = process.env[name];
    if (typeof value !== 'string' || !value.trim()) throw new Error('configuration');
    return value;
  };
  const uuid = value => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new Error('configuration');
    return value.toLowerCase();
  };
  const baseUrl = required('FAC_POS_STAGING_BASE_URL');
  const accessToken = required('FAC_POS_STAGING_ACCESS_TOKEN');
  const merchantId = uuid(required('FAC_POS_STAGING_MERCHANT_ID'));
  const storeId = uuid(required('FAC_POS_STAGING_STORE_ID'));
  const terminal = process.env.FAC_POS_STAGING_TERMINAL_ID;
  const transaction = process.env.FAC_POS_STAGING_CLIENT_TRANSACTION_ID;
  const caseValue = process.env.FAC_POS_STAGING_CASE_ID;
  const request = process.env.FAC_POS_STAGING_REQUEST_ID;
  if (Boolean(terminal) !== Boolean(transaction) || Boolean(caseValue) !== Boolean(request) || (caseValue && !terminal)) {
    throw new Error('configuration');
  }
  const sale = terminal ? {merchantId, storeId, terminalId: uuid(terminal), clientTransactionId: uuid(transaction)} : null;
  const hold = caseValue ? {...sale, caseId: uuid(caseValue), requestId: uuid(request)} : null;
  const client = createPosApiClient({baseUrl, timeoutMs: 10000});
  let checks = 0;
  await client.ping(); checks += 1;
  const me = await client.me(accessToken); checks += 1;
  const context = await client.context(accessToken); checks += 1;
  const merchant = context.merchants.find(row => row.id.toLowerCase() === merchantId);
  if (context.userId.toLowerCase() !== me.id.toLowerCase() ||
      !merchant?.stores.some(row => row.id.toLowerCase() === storeId)) throw new Error('scope');
  if (sale) {
    if (!['OWNER', 'MANAGER'].includes(merchant.role)) throw new Error('scope');
    await client.saleRecoveryStatus({accessToken, ...sale}); checks += 1;
  }
  if (hold) {
    if (merchant.role !== 'OWNER') throw new Error('scope');
    await client.saleRecoveryReviewStatus({accessToken, ...hold}); checks += 1;
  }
  // No tokens, URLs, identities or server records in logs/artifacts.
  process.stdout.write(`Read-only staging transport checks passed: ${checks}. No mutation was sent.\n`);
}

main().catch(error => {
  const known = new Set(['CONFIGURATION', 'UNAUTHORIZED', 'FORBIDDEN', 'HTTP_ERROR',
    'NETWORK_UNAVAILABLE', 'TIMEOUT', 'INVALID_RESPONSE']);
  const kind = known.has(error?.kind) ? error.kind : 'CONFIGURATION_OR_SCOPE';
  process.stderr.write(`Read-only staging transport check failed: ${kind}. No response body or credentials logged.\n`);
  process.exitCode = 1;
});
