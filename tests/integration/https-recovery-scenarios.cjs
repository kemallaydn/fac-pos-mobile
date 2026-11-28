/* eslint-env es2022, node */
'use strict';

const assert = require('node:assert/strict');
const {createServer} = require('node:https');
const {X509Certificate} = require('node:crypto');
const {channel} = require('node:diagnostics_channel');
const {connect, getCACertificates, setDefaultCACertificates} = require('node:tls');
const {once} = require('node:events');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const {join, resolve} = require('node:path');
const {readFileSync, writeFileSync, existsSync, openSync, fsyncSync, closeSync} = require('node:fs');
const test = require('node:test');

const repo = resolve(__dirname, '../..');
const compiled = process.env.FAC_POS_CONTRACT_COMPILED_ROOT;
const certificates = process.env.FAC_POS_CONTRACT_CERT_DIR;
assert.ok(compiled && certificates, 'Run the outer HTTPS contract gate, not this child directly');
assert.equal(process.env.NODE_TLS_REJECT_UNAUTHORIZED, '1');

// Node 24's built-in fetch and TLS handshake must trust the *isolated SAMPLE leaf pin*
// only inside this disposable child process. Explicitly add it before the first
// connection; The trusted process adds only the exact disposable public leaf.
// Preserve all system/bundled trust anchors and require normal certificate checks.
// The separate untrusted child never loads this pin and must reject the peer.
if (process.env.FAC_POS_CONTRACT_MODE === 'trusted') {
  assert.equal(typeof setDefaultCACertificates, 'function', 'Node 24.5+ required for strict SAMPLE CA test');
  const caPem = readFileSync(join(certificates, 'trust.pem'), 'utf8');
  assert.match(caPem, /^-----BEGIN CERTIFICATE-----/);
  const expectedLeafPin = new X509Certificate(caPem).fingerprint256;
  const containsPinnedLeaf = certs => certs.some(pem => {
    try {return new X509Certificate(pem).fingerprint256 === expectedLeafPin;}
    catch {return false;}
  });
  const extraHasPinnedLeaf = containsPinnedLeaf(getCACertificates('extra'));
  setDefaultCACertificates([...getCACertificates('default'), caPem]);
  const defaultHasPinnedLeaf = containsPinnedLeaf(getCACertificates('default'));
  // Trust membership only, never reveal PEM, secrets, or certificate fingerprints.
  process.stderr.write('SAMPLE_NODE_PIN_EXTRA_' + extraHasPinnedLeaf +
    '_DEFAULT_' + defaultHasPinnedLeaf + String.fromCharCode(10));
}
const {createPosApiClient} = require(join(compiled, 'src/infrastructure/http/PosApiClient.js'));
const {createHoldReviewSubmission} = require(join(compiled, 'src/features/recovery/createHoldReviewSubmission.js'));
const fixture = JSON.parse(readFileSync(join(repo, 'contracts/backend-v1/recovery.samples.json'), 'utf8'));
const contract = JSON.parse(readFileSync(join(repo, 'contracts/backend-v1/recovery.openapi.snapshot.json'), 'utf8'));
let reportedNodeTlsServerPath = false;
let reportedStrictPeer = false;
const TOKEN = 'sample.owner-token.v1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BASE = '/api/v1/sale-recovery';
const requestId = fixture.requestReceipt.requestId;
const evidenceId = fixture.requestReceipt.evidenceId;
const caseId = fixture.handoff.caseId;
const responseSamples = {
  'GET /api/v1/system/ping': 'ping',
  'GET /api/v1/auth/me': 'user',
  'GET /api/v1/auth/context': 'context',
  [`GET ${BASE}/status`]: 'saleStatus',
  [`GET ${BASE}/reconciliation`]: 'handoff',
  [`GET ${BASE}/evidence`]: 'evidence',
  [`POST ${BASE}/review-requests/{requestId}/submit`]: 'requestReceipt',
  [`GET ${BASE}/review-requests/{requestId}`]: 'requestStatus',
};

// This deliberately small validator covers every validation keyword in the pinned
// subset and fails closed when a new keyword is added. Production decoders are also
// exercised over the wire. It is not a replacement general OpenAPI validator.
const keywords = new Set(['$ref', 'type', 'additionalProperties', 'required', 'properties',
  'items', 'format', 'minLength', 'maxLength', 'minimum', 'maximum', 'minItems', 'maxItems',
  'enum', 'const', 'pattern', 'description', 'example', 'default', 'nullable']);
function validate(value, schema, label) {
  for (const key of Object.keys(schema)) assert.ok(keywords.has(key), `Unsupported schema keyword ${key}`);
  if (schema.$ref) {
    const prefix = '#/components/schemas/';
    assert.ok(schema.$ref.startsWith(prefix));
    return validate(value, contract.components.schemas[schema.$ref.slice(prefix.length)], label);
  }
  const accepted = Array.isArray(schema.type) ? schema.type : [schema.type];
  const actual = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
  if (value === null && schema.nullable === true) return;
  assert.ok(accepted.includes(actual) || (accepted.includes('integer') && Number.isInteger(value)), `${label}: ${actual}`);
  if (schema.enum) assert.ok(schema.enum.includes(value), `${label}: enum`);
  if ('const' in schema) assert.deepEqual(value, schema.const, `${label}: const`);
  if (actual === 'object') {
    for (const key of schema.required ?? []) assert.ok(Object.hasOwn(value, key), `${label}.${key}: required`);
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) assert.ok(Object.hasOwn(schema.properties, key), `${label}.${key}: extra field`);
    }
    for (const [key, item] of Object.entries(value)) validate(item, schema.properties[key], `${label}.${key}`);
  }
  if (actual === 'array') {
    if (schema.minItems !== undefined) assert.ok(value.length >= schema.minItems, label);
    if (schema.maxItems !== undefined) assert.ok(value.length <= schema.maxItems, label);
    value.forEach((item, i) => validate(item, schema.items, `${label}[${i}]`));
  }
  if (actual === 'string') {
    if (schema.minLength !== undefined) assert.ok(value.length >= schema.minLength, label);
    if (schema.maxLength !== undefined) assert.ok(value.length <= schema.maxLength, label);
    if (schema.pattern) assert.match(value, new RegExp(schema.pattern), label);
    if (schema.format === 'uuid') assert.match(value, UUID, label);
    if (schema.format === 'date-time') assert.ok(Number.isFinite(Date.parse(value)), label);
  }
  if (actual === 'number') {
    if (schema.minimum !== undefined) assert.ok(value >= schema.minimum, label);
    if (schema.maximum !== undefined) assert.ok(value <= schema.maximum, label);
  }
}

const query = () => ({accessToken: TOKEN, ...fixture.query});
const reviewQuery = () => ({...query(), caseId, requestId});
function session() {
  return {accessToken: TOKEN, accessTokenExpiresAt: '2099-01-01T00:00:00Z',
    user: structuredClone(fixture.user), context: structuredClone(fixture.context)};
}

function routeFor(method, path) {
  for (const key of Object.keys(contract.operations)) {
    const [candidateMethod, candidatePath] = key.split(' ');
    const expression = candidatePath.replace('{requestId}', '([0-9a-f-]{36})');
    const match = new RegExp('^' + expression + '$', 'i').exec(path);
    if (method === candidateMethod && match) return {key, pathRequestId: match[1]};
  }
  return null;
}

/** Only a SAMPLE HTTP peer. No Spring, identity provider, PostgreSQL or payment SDK runs here. */
async function withSampleServer(options, run) {
  const requests = [];
  const errors = [];
  let recorded = false;
  const server = createServer({key: readFileSync(join(certificates, 'server.key')),
    cert: readFileSync(join(certificates, 'server.pem'))}, (req, res) => {
    async function handle() {
      const url = new URL(req.url, 'https://127.0.0.1');
      const body = [];
      for await (const chunk of req) body.push(chunk);
      const request = {method: req.method, path: url.pathname, query: Object.fromEntries(url.searchParams),
        headers: req.headers, body: Buffer.concat(body).toString('utf8')};
      requests.push(request);
      const route = routeFor(req.method, url.pathname);
      assert.ok(route, 'Only supplied shipped API routes may be called');
      const operation = contract.operations[route.key];
      assert.equal(operation.requestBodyAllowed, false);
      assert.equal(request.body, '');
      assert.equal(request.headers['content-type'], undefined);
      assert.equal(request.headers.accept, 'application/json');
      const parameters = operation.parameters.filter(p => p.in === 'query');
      assert.deepEqual([...url.searchParams.keys()].sort(), parameters.map(p => p.name).sort());
      for (const parameter of parameters) {
        const raw = url.searchParams.get(parameter.name);
        const value = parameter.schema.type === 'integer' ? Number(raw) : raw;
        validate(value, parameter.schema, `${route.key}?${parameter.name}`);
      }
      if (route.pathRequestId) assert.match(route.pathRequestId, UUID);
      if (url.pathname.startsWith(BASE)) assert.equal(request.headers['cache-control'], 'no-store');
      function send(status, value) {
        res.writeHead(status, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'});
        res.end(JSON.stringify(value));
      }
      if (operation.security.length) {
        if (request.headers.authorization !== `Bearer ${TOKEN}`) return send(401, {});
      } else {
        assert.equal(request.headers.authorization, undefined);
      }
      if (url.pathname.startsWith(BASE)) {
        const expected = {...fixture.query, caseId, evidenceId};
        for (const [key, value] of Object.entries(request.query)) {
          if (key in expected && value !== expected[key]) return send(403, {});
        }
      }
      if (options.forbid && url.pathname.startsWith(BASE)) return send(403, {});
      if (options.timeoutPath === url.pathname) return; // Deliberate open socket until client abort.
      if (options.redirectPath === url.pathname) {
        res.writeHead(307, {Location: '/api/v1/system/ping'});
        return res.end();
      }
      if (options.invalidJsonPath === url.pathname) {
        res.writeHead(200, {'Content-Type': 'application/json'});
        return res.end('{malformed');
      }
      if (url.pathname.endsWith('/submit')) {
        assert.equal(route.pathRequestId, requestId);
        if (options.beforeSubmit) options.beforeSubmit(request);
        recorded = true;
        if (options.dropSubmitResponse) return res.destroy();
      }
      if (route.key === `GET ${BASE}/review-requests/{requestId}` && options.requireRecorded && !recorded) {
        return send(404, {});
      }
      let response = structuredClone(fixture[responseSamples[route.key]]);
      if (options.transform) response = options.transform(route.key, response);
      return send(200, response);
    }
    handle().catch(error => {errors.push(error); res.destroy();});
  });
  // Count only connection events, never log network addresses or certificates.
  const serverTls = {tcp: 0, secure: 0, rejected: 0};
  server.on('connection', () => {serverTls.tcp++;});
  server.on('secureConnection', () => {serverTls.secure++;});
  server.on('tlsClientError', () => {serverTls.rejected++;});
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const baseUrl = `https://127.0.0.1:${server.address().port}`;
  try {
    if (process.env.FAC_POS_CONTRACT_MODE === 'trusted') {
      // Independently verify the signer, subject and hostname before probing
      // the connection. This distinguishes malformed ephemeral certificates
      // from a TLS transport or local machine trust-store failure.
      const pinned = new X509Certificate(readFileSync(join(certificates, 'trust.pem')));
      const leaf = new X509Certificate(readFileSync(join(certificates, 'server.pem')));
      assert.equal(leaf.ca, false, 'SAMPLE leaf must not be a certificate authority');
      assert.equal(pinned.fingerprint256, leaf.fingerprint256, 'SAMPLE trust must pin the exact leaf');
      assert.equal(leaf.issuer, leaf.subject, 'SAMPLE leaf must be self-signed');
      assert.equal(leaf.verify(leaf.publicKey), true, 'SAMPLE self-signature mismatch');
      assert.ok(leaf.checkHost('localhost'), 'SAMPLE hostname mismatch');
      assert.equal(leaf.checkIP('127.0.0.1'), '127.0.0.1', 'SAMPLE IP SAN mismatch');
    }
    if (process.env.FAC_POS_CONTRACT_MODE === 'trusted') {
      // Fail-closed independent CA chain handshake. macOS Node 24 on the
      // self-hosted runner rejects even an explicitly leaf-pinned tls.connect
      // probe before we can test the production HTTP client. Use the existing
      // OpenSSL verifier with an actual TLS handshake, not a mocked transport.
      // The production fetch still MUST verify TLS itself in every scenario.
      // The separate untrusted child still MUST reject the same server.
      await new Promise((resolveProbe, rejectProbe) => {
        const child = execFile('openssl', [
          's_client', '-connect', '127.0.0.1:' + server.address().port,
          '-servername', 'localhost', '-CAfile', join(certificates, 'trust.pem'),
          '-verify_return_error',
        ], {encoding: 'utf8', timeout: 5000, maxBuffer: 65536}, (error, stdout, stderr) => {
          if (error) {
            rejectProbe(new Error('SAMPLE_OPENSSL_TLS_PREFLIGHT_FAILED_' + String(error.code || error.signal || 'UNKNOWN')));
            return;
          }
          // OpenSSL/LibreSSL may exit 0 without certificate validation if the
          // verification flag is unsupported. Demand an explicit success code.
          if (!/Verify return code: 0 \(ok\)/i.test(stdout + '\n' + stderr)) {
            rejectProbe(new Error('SAMPLE_OPENSSL_TLS_PREFLIGHT_UNVERIFIED'));
            return;
          }
          resolveProbe();
        });
        child.stdin.end(); // s_client completes after verified handshake.
      });
    }
    if (process.env.FAC_POS_CONTRACT_MODE === 'trusted' && !reportedStrictPeer) {
      reportedStrictPeer = true;
      // Independent Node TLS probe uses the exact throwaway leaf pin and requires
      // certificate verification. It never bypasses TLS or sends HTTP.
      // Compare only boolean peer identity and a sanitized error code.
      const expectedLeaf = new X509Certificate(
        readFileSync(join(certificates, 'server.pem'))).fingerprint256;
      const probeResult = await new Promise(resolveProbe => {
        const socket = connect({
          host: '127.0.0.1', port: server.address().port,
          servername: 'localhost', ca: readFileSync(join(certificates, 'trust.pem')),
          rejectUnauthorized: true, timeout: 3000,
        });
        let finished = false;
        const finish = (status, error) => {
          if (finished) return;
          finished = true;
          let peer = 'UNAVAILABLE';
          try {
            const certificate = socket.getPeerCertificate(true);
            if (certificate && certificate.raw) {
              peer = new X509Certificate(certificate.raw).fingerprint256 === expectedLeaf ?
                'EXPECTED' : 'OTHER';
            }
          } catch {}
          const raw = error && error.code;
          const code = typeof raw === 'string' && /^[A-Z][A-Z0-9_]{0,99}$/.test(raw)
            ? raw : 'NONE';
          socket.destroy();
          resolveProbe(status + '_PEER_' + peer + '_CODE_' + code);
        };
        socket.once('secureConnect', () => finish(socket.authorized ? 'VERIFIED' : 'DENIED'));
        socket.once('error', error => finish('ERROR', error));
        socket.once('timeout', () => finish('TIMEOUT'));
      });
      process.stderr.write('SAMPLE_STRICT_NODE_TLS_' + probeResult + String.fromCharCode(10));
    }
    // Exercise the real Node fetch transport unchanged. If it fails, emit
    // only the sanitized underlying error code, never tokens, URLs, or certs.
    // The production client continues to map any failure to NETWORK_UNAVAILABLE.
    let reportedFetchFailure = false;
    // Inspect Undici's requested destination without exposing hostnames,
    // URLs, bearer tokens, certificate data, or network traffic.
    const undiciConnect = channel('undici:client:beforeConnect');
    const expectedPort = String(server.address().port);
    let peerRoute = 'UNSEEN';
    const onBeforeConnect = message => {
      const params = message && message.connectParams;
      const hostname = params && params.hostname;
      const host = params && params.host;
      const port = params && params.port;
      if (typeof hostname === 'string' || typeof host === 'string') {
        const local = hostname === '127.0.0.1' ||
          host === '127.0.0.1' || host === '127.0.0.1:' + expectedPort;
        peerRoute = local && String(port) === expectedPort ? 'LOCAL' : 'OTHER';
      }
    };
    undiciConnect.subscribe(onBeforeConnect);
    try {
      async function observedNativeFetch(url, init) {
        try {
          return await fetch(url, init);
        } catch (error) {
          if (!reportedFetchFailure && process.env.FAC_POS_CONTRACT_MODE === 'trusted') {
            const cause = error && error.cause;
            const raw = cause && cause.code;
            const code = typeof raw === 'string' && /^[A-Z][A-Z0-9_]{0,99}$/.test(raw)
              ? raw : 'UNKNOWN';
            process.stderr.write('SAMPLE_NATIVE_FETCH_CAUSE_' + code +
              '_ROUTE_' + peerRoute + String.fromCharCode(10));
            reportedFetchFailure = true;
          }
          throw error;
        }
      }
      // Baseline excludes our separately authenticated OpenSSL preflight.
      // Native fetch failures expose one boolean-only socket diagnostic, so
      // we can distinguish actual server traffic from a local routing shim.
      const beforeNative = {...serverTls};
      try {
        await run({baseUrl, requests, client: createPosApiClient({
          baseUrl, timeoutMs: 1000, transport: observedNativeFetch,
        })});
      } catch (error) {
        if (!reportedNodeTlsServerPath && process.env.FAC_POS_CONTRACT_MODE === 'trusted') {
          reportedNodeTlsServerPath = true;
          process.stderr.write('SAMPLE_NODE_TLS_SERVER_TCP_' + (serverTls.tcp > beforeNative.tcp) +
            '_SECURE_' + (serverTls.secure > beforeNative.secure) +
            '_CLIENT_ERROR_' + (serverTls.rejected > beforeNative.rejected) +
            String.fromCharCode(10));
        }
        throw error;
      }
    } finally {
      undiciConnect.unsubscribe(onBeforeConnect);
    }
    assert.deepEqual(errors, [], 'SAMPLE server wire assertions');
  } finally {
    server.closeAllConnections();
    await new Promise(resolveClosed => server.close(resolveClosed));
  }
}

/** Test-only file port: proves coordinator uses persisted IDs after recreation.
 * It does not simulate or certify Android SQLite durability or process-kill behavior.
 */
function fileJournal(name) {
  const file = join(certificates, `${name}.sample-journal.json`);
  function read() {return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;}
  function write(record) {
    writeFileSync(file, JSON.stringify(record), {mode: 0o600});
    const handle = openSync(file, 'r');
    try {fsyncSync(handle);} finally {closeSync(handle);}
  }
  return {file, read,
    port: {
      async pending(scope) {
        const row = read();
        if (!row) return null;
        assert.deepEqual(row.scope, scope);
        return row.observed ? null : row.pending;
      },
      async prepare(scope, target) {
        assert.equal(read(), null, 'SAMPLE request ID is allocated once');
        const pending = {...target, requestId};
        write({scope, pending, observed: false});
        return pending;
      },
      async observe(scope, pending) {
        const row = read();
        assert.deepEqual(row.scope, scope);
        assert.deepEqual(row.pending, pending);
        write({...row, observed: true});
      },
    }};
}

function coordinator(baseUrl, journal) {
  return createHoldReviewSubmission({clientForOrigin: origin => createPosApiClient({baseUrl: origin, timeoutMs: 1000}),
    journal: journal.port, isCurrent: () => true});
}
function input(baseUrl) {
  return {baseUrl, session: session(), merchantId: fixture.query.merchantId,
    storeId: fixture.query.storeId, confirmed: true,
    preview: {handoff: structuredClone(fixture.handoff), entry: structuredClone(fixture.evidence.entries[0]), page: 0, limit: 20}};
}
function failure(kind, status) {
  return error => error?.kind === kind && (status === undefined || error.status === status);
}

if (process.env.FAC_POS_CONTRACT_MODE === 'untrusted') {
  test('untrusted ephemeral CA is rejected before any HTTP request', async () => {
    assert.equal(process.env.NODE_EXTRA_CA_CERTS, undefined);
    await withSampleServer({}, async ({client, requests}) => {
      await assert.rejects(client.ping(), failure('NETWORK_UNAVAILABLE'));
      assert.equal(requests.length, 0);
    });
  });
} else {
  test('authored SAMPLE responses conform to all eight pinned backend schema shapes', () => {
    assert.equal(fixture.classification, 'SAMPLE_NOT_LIVE_PROVIDER_DATA');
    assert.equal(contract.source.classification, 'PINNED_SOURCE_SCHEMA');
    assert.match(contract.source.commit, /^[0-9a-f]{40}$/);
    assert.match(contract.source.sha256, /^[0-9a-f]{64}$/);
    assert.deepEqual(Object.keys(responseSamples).sort(), Object.keys(contract.responses).sort());
    for (const [operation, sample] of Object.entries(responseSamples)) validate(fixture[sample], contract.responses[operation], sample);
    // Validator must reject field drift; then production strict decoders are checked separately.
    assert.throws(() => validate({...fixture.saleStatus, unexpected: true}, contract.responses[`GET ${BASE}/status`], 'negative'));
  });

  test('real HTTPS production client preserves paths, bearer, exact query, no body and no-store', async () => {
    await withSampleServer({}, async ({client, requests}) => {
      assert.deepEqual(await client.ping(), fixture.ping);
      assert.deepEqual(await client.me(TOKEN), fixture.user);
      assert.deepEqual(await client.context(TOKEN), fixture.context);
      assert.deepEqual(await client.saleRecoveryStatus(query()), fixture.saleStatus);
      assert.deepEqual(await client.saleRecoveryReconciliation(query()), fixture.handoff);
      assert.deepEqual(await client.saleRecoveryEvidence({...query(), caseId, page: 0, limit: 20}), fixture.evidence);
      assert.deepEqual(await client.submitSaleRecoveryReview({...reviewQuery(), evidenceId}), fixture.requestReceipt);
      assert.deepEqual(await client.saleRecoveryReviewStatus(reviewQuery()), fixture.requestStatus);
      assert.equal(requests.length, 8);
      assert.equal(requests.filter(r => r.method === 'POST').length, 1);
      const submit = requests.find(r => r.method === 'POST');
      assert.equal(submit.path, `${BASE}/review-requests/${requestId}/submit`);
      assert.deepEqual(submit.query, {...fixture.query, caseId, evidenceId});
      assert.ok(requests.every(r => r.body === '' && !r.path.includes(TOKEN)));
    });
  });

  test('401, denied feature/scope and foreign store map to distinct fail-closed errors', async () => {
    await withSampleServer({}, async ({client, requests}) => {
      await assert.rejects(client.saleRecoveryStatus({...query(), accessToken: 'sample.rejected-token'}), failure('UNAUTHORIZED', 401));
      await assert.rejects(client.saleRecoveryStatus({...query(), storeId: '00000000-0000-0000-0000-000000000099'}), failure('FORBIDDEN', 403));
      assert.equal(requests.length, 2);
    });
    await withSampleServer({forbid: true}, async ({client}) => {
      await assert.rejects(client.saleRecoveryStatus(query()), failure('FORBIDDEN', 403));
    });
  });

  test('malformed JSON, unexpected fields and cross-scope responses are rejected over TLS', async () => {
    await withSampleServer({invalidJsonPath: `${BASE}/status`}, async ({client}) => {
      await assert.rejects(client.saleRecoveryStatus(query()), failure('INVALID_RESPONSE'));
    });
    for (const transform of [
      (key, response) => ({...response, unexpected: true}),
      (key, response) => ({...response, storeId: '00000000-0000-0000-0000-000000000099'}),
    ]) {
      await withSampleServer({transform}, async ({client}) => {
        await assert.rejects(client.saleRecoveryStatus(query()), failure('INVALID_RESPONSE'));
      });
    }
  });

  test('timeout and redirect are bounded and never retried or followed', async () => {
    await withSampleServer({timeoutPath: `${BASE}/status`}, async ({baseUrl, requests}) => {
      const client = createPosApiClient({baseUrl, timeoutMs: 100});
      await assert.rejects(client.saleRecoveryStatus(query()), failure('TIMEOUT'));
      assert.equal(requests.length, 1);
    });
    await withSampleServer({redirectPath: `${BASE}/status`}, async ({client, requests}) => {
      await assert.rejects(client.saleRecoveryStatus(query()), failure('NETWORK_UNAVAILABLE'));
      assert.equal(requests.length, 1);
    });
  });

  test('lost HOLD POST response uses persisted request ID and recreated coordinator performs GET-only recovery', async () => {
    const journal = fileJournal('lost-response');
    await withSampleServer({dropSubmitResponse: true, requireRecorded: true, beforeSubmit: request => {
      const row = journal.read();
      assert.equal(row.observed, false);
      assert.equal(row.pending.requestId, requestId);
      assert.equal(row.pending.evidenceId, request.query.evidenceId);
      assert.equal(row.pending.clientTransactionId, request.query.clientTransactionId);
      assert.equal(row.pending.caseId, request.query.caseId);
    }}, async ({baseUrl, requests}) => {
      const first = coordinator(baseUrl, journal);
      await assert.rejects(first.submit(input(baseUrl)), failure('NETWORK_UNAVAILABLE'));
      assert.equal(first.isBlocked(), true);
      await assert.rejects(first.submit(input(baseUrl)), /HOLD recovery required/);
      const beforeRecovery = requests.length;
      const restarted = coordinator(baseUrl, fileJournal('lost-response'));
      const observed = await restarted.recover(input(baseUrl));
      assert.equal(observed.requestId, requestId);
      assert.equal(observed.state, 'PENDING');
      assert.equal(restarted.isBlocked(), false);
      assert.equal(journal.read().observed, true);
      assert.equal(requests.filter(r => r.method === 'POST').length, 1);
      assert.ok(requests.slice(beforeRecovery).every(r => r.method === 'GET'));
      const recovered = requests.slice(beforeRecovery).find(r => r.path === `${BASE}/review-requests/${requestId}`);
      assert.deepEqual(recovered.query, {...fixture.query, caseId});
      assert.equal(fixture.handoff.status, 'OPEN'); // No simulated payment, approval or sale release.
    });
  });

  test('successful POST receipt alone keeps the journal pending until exact authorized GET', async () => {
    const journal = fileJournal('successful-receipt');
    await withSampleServer({requireRecorded: true}, async ({baseUrl, requests}) => {
      const submission = coordinator(baseUrl, journal);
      assert.deepEqual(await submission.submit(input(baseUrl)), fixture.requestReceipt);
      assert.equal(journal.read().observed, false);
      assert.equal(submission.isBlocked(), true);
      await submission.recover(input(baseUrl));
      assert.equal(journal.read().observed, true);
      assert.equal(requests.filter(r => r.method === 'POST').length, 1);
    });
  });

  test('foreign request ownership or mismatched evidence cannot observe a persisted obligation', async () => {
    for (const variant of ['owner', 'evidence']) {
      const journal = fileJournal(`mismatch-${variant}`);
      await withSampleServer({dropSubmitResponse: true, transform: (key, response) => {
        if (key !== `GET ${BASE}/review-requests/{requestId}`) return response;
        return {...response, entry: {...response.entry, ...(variant === 'owner'
          ? {ownRequest: false} : {evidenceId: '00000000-0000-0000-0000-000000000099'})}};
      }}, async ({baseUrl, requests}) => {
        const submission = coordinator(baseUrl, journal);
        await assert.rejects(submission.submit(input(baseUrl)), failure('NETWORK_UNAVAILABLE'));
        await assert.rejects(submission.recover(input(baseUrl)), /HOLD observation mismatch/);
        assert.equal(submission.isBlocked(), true);
        assert.equal(journal.read().observed, false);
        assert.equal(requests.filter(r => r.method === 'POST').length, 1);
      });
    }
  });

  test('fresh OWNER revocation aborts before preparation and dispatch', async () => {
    const journal = fileJournal('revoked-owner');
    await withSampleServer({transform: (key, response) => key === 'GET /api/v1/auth/context'
      ? {...response, merchants: response.merchants.map(m => ({...m, role: 'MANAGER'}))} : response}, async ({baseUrl, requests}) => {
      await assert.rejects(coordinator(baseUrl, journal).submit(input(baseUrl)), /scope unavailable/);
      assert.equal(journal.read(), null);
      assert.ok(requests.every(r => r.method === 'GET'));
      assert.equal(requests.length, 1);
    });
  });

  test('opt-in staging script runs five read-only checks against SAMPLE TLS peer without logging scope', async () => {
    await withSampleServer({}, async ({baseUrl, requests}) => {
      const env = {...process.env,
        FAC_POS_STAGING_BASE_URL: baseUrl, FAC_POS_STAGING_ACCESS_TOKEN: TOKEN,
        FAC_POS_STAGING_MERCHANT_ID: fixture.query.merchantId,
        FAC_POS_STAGING_STORE_ID: fixture.query.storeId,
        FAC_POS_STAGING_TERMINAL_ID: fixture.query.terminalId,
        FAC_POS_STAGING_CLIENT_TRANSACTION_ID: fixture.query.clientTransactionId,
        FAC_POS_STAGING_CASE_ID: caseId, FAC_POS_STAGING_REQUEST_ID: requestId};
      delete env.NODE_TEST_CONTEXT;
      const result = await promisify(execFile)(process.execPath,
        ['--experimental-strip-types', join(repo, 'scripts/verify-staging-readonly.mjs')],
        {env, timeout: 10000, encoding: 'utf8'});
      assert.equal(result.stdout, 'Read-only staging transport checks passed: 5. No mutation was sent.\n');
      assert.ok(!result.stdout.includes(TOKEN) && !result.stdout.includes(fixture.query.merchantId));
      assert.equal(requests.length, 5);
      assert.ok(requests.every(r => r.method === 'GET'));
    });
  });
}
