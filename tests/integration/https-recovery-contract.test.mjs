/* eslint-env es2022, node */
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {connect, createServer} from 'node:tls';
import {once} from 'node:events';
import ts from 'typescript';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** Compile the actual production dependency graph; never replace client/coordinator logic. */
function compileProductionGraph(destination) {
  const completed = new Set();
  function compile(source) {
    if (completed.has(source)) return;
    assert.ok(source.startsWith(join(repo, 'src') + sep));
    completed.add(source);
    const emitted = ts.transpileModule(readFileSync(source, 'utf8'), {
      fileName: source,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        rewriteRelativeImportExtensions: true,
      },
      reportDiagnostics: true,
    });
    const errors = (emitted.diagnostics ?? []).filter(d => d.category === ts.DiagnosticCategory.Error);
    assert.deepEqual(errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')), []);
    const target = join(destination, relative(repo, source).replace(/\.ts$/, '.js'));
    mkdirSync(dirname(target), {recursive: true});
    writeFileSync(target, emitted.outputText);
    for (const match of emitted.outputText.matchAll(/require\(["']([^"']+)["']\)/g)) {
      const dependency = match[1];
      assert.ok(dependency.startsWith('.'), `Unexpected runtime dependency: ${dependency}`);
      const base = resolve(dirname(source), dependency.replace(/\.(js|ts)$/, ''));
      compile(base + '.ts');
    }
  }
  writeFileSync(join(destination, 'package.json'), '{"type":"commonjs"}\n');
  compile(join(repo, 'src/infrastructure/http/PosApiClient.ts'));
  compile(join(repo, 'src/features/recovery/createHoldReviewSubmission.ts'));
  assert.ok(completed.size >= 4, 'Production coordinator dependencies must be included');
}

function createEphemeralCertificates(directory) {
  // Config-based SAN works with macOS OpenSSL/LibreSSL; no unsupported -addext.
  const config = join(directory, 'sample-openssl.cnf');
  writeFileSync(config, `[req]
distinguished_name = dn
prompt = no
[dn]
CN = FAC POS SAMPLE Contract CA
[v3_ca]
basicConstraints = critical,CA:true
keyUsage = critical,keyCertSign,cRLSign
subjectKeyIdentifier = hash
[server_cert]
basicConstraints = critical,CA:false
keyUsage = critical,digitalSignature,keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = @alt_names
[alt_names]
DNS.1 = localhost
IP.1 = 127.0.0.1
`);
  function openssl(args) {
    try {
      execFileSync('openssl', args, {cwd: directory, stdio: 'pipe', timeout: 20000});
    } catch (error) {
      throw new Error(`OpenSSL certificate setup failed (${error.code ?? error.status}). Install OpenSSL; TLS verification must stay enabled.`);
    }
  }
  openssl(['version']);
  openssl(['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '1',
    '-config', config, '-extensions', 'v3_ca', '-keyout', 'ca.key', '-out', 'ca.pem']);
  openssl(['req', '-new', '-newkey', 'rsa:2048', '-nodes', '-sha256',
    '-config', config, '-subj', '/CN=localhost', '-keyout', 'server.key', '-out', 'server.csr']);
  openssl(['x509', '-req', '-in', 'server.csr', '-CA', 'ca.pem', '-CAkey', 'ca.key',
    '-CAcreateserial', '-out', 'server.pem', '-days', '1', '-sha256',
    '-extfile', config, '-extensions', 'server_cert']);
  // Fail immediately if macOS OpenSSL created an invalid CA/leaf relationship.
  // TLS verification itself remains enabled for the production-client test.
  openssl(['verify', '-CAfile', 'ca.pem', 'server.pem']);
  chmodSync(join(directory, 'ca.key'), 0o600);
  chmodSync(join(directory, 'server.key'), 0o600);
}

test('POS-INT-005 production client/coordinator against a local HTTPS SAMPLE contract server', {timeout: 60000}, t => {
  assert.notEqual(process.env.NODE_TLS_REJECT_UNAUTHORIZED, '0', 'Run with TLS verification enabled');
  const directory = mkdtempSync(join(tmpdir(), 'fac-pos-https-sample-'));
  chmodSync(directory, 0o700);
  try {
    const compiled = join(directory, 'compiled');
    mkdirSync(compiled);
    compileProductionGraph(compiled);
    createEphemeralCertificates(directory);
    for (const mode of ['trusted', 'untrusted']) {
      const env = {...process.env, NODE_TLS_REJECT_UNAUTHORIZED: '1',
        FAC_POS_CONTRACT_COMPILED_ROOT: compiled,
        FAC_POS_CONTRACT_CERT_DIR: directory,
        FAC_POS_CONTRACT_MODE: mode};
      // Node reads extra CAs only at process start. Do not disable verification or use a fake fetch.
      delete env.NODE_EXTRA_CA_CERTS;
      delete env.NODE_OPTIONS;
      delete env.NODE_TEST_CONTEXT;
      // The SAMPLE peer is loopback-only. Never let host runner proxy settings
      // redirect the certificate-verifying test to an external proxy.
      delete env.NODE_USE_ENV_PROXY;
      for (const name of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY',
                          'http_proxy', 'https_proxy', 'all_proxy']) delete env[name];
      env.NO_PROXY = '127.0.0.1,localhost,::1';
      env.no_proxy = env.NO_PROXY;
      // macOS Node 24 native fetch did not honor the generated CA even when
      // both NODE_EXTRA_CA_CERTS and tls.getCACertificates('default') contained
      // it. Select OpenSSL's explicit, ephemeral CA file at process startup for
      // the trusted test only. Keep certificate verification on in both modes.
      // An untrusted test child never receives the SAMPLE CA or this flag.
      delete env.NODE_USE_SYSTEM_CA;
      delete env.SSL_CERT_FILE;
      delete env.SSL_CERT_DIR;
      const nodeArgs = [];
      if (mode === 'trusted') {
        env.NODE_EXTRA_CA_CERTS = join(directory, 'ca.pem');
        env.SSL_CERT_FILE = join(directory, 'ca.pem');
        nodeArgs.push('--use-openssl-ca');
      }
      nodeArgs.push('--test', '--test-reporter=tap',
        join(repo, 'tests/integration/https-recovery-scenarios.cjs'));
      const result = spawnSync(process.execPath, nodeArgs,
        {cwd: repo, env, encoding: 'utf8', timeout: 25000, maxBuffer: 1024 * 1024});
      t.diagnostic(`${mode} TLS child:\n${result.stdout ?? ''}`);
      assert.ifError(result.error);
      assert.equal(result.signal, null, `Child interrupted: ${result.signal}`);
      assert.equal(result.status, 0, `${mode} child failed:\n${result.stdout}\n${result.stderr}`);
      assert.match(result.stdout, mode === 'trusted' ? /# tests 10\b/ : /# tests 1\b/, 'All child scenarios must execute');
    }
  } finally {
    rmSync(directory, {recursive: true, force: true});
  }
});

// A strict TLS contrast: trust precisely the self-signed leaf on loopback.
// A CA-signed SAMPLE server fails on the Mac runner even with an explicit CA.
// This independent comparison tells us whether Node's trusted certificate
// handling is broken for *all* local peers or only for a generated CA chain.
// No HTTPS request, TLS bypass, external host, or production code is involved.
test('POS-INT-005 pinned self-signed loopback TLS contrast', {timeout: 12000}, async t => {
  const directory = mkdtempSync(join(tmpdir(), 'fac-pos-strict-peer-'));
  let server;
  try {
    const config = join(directory, 'selfsigned.cnf');
    writeFileSync(config, [
      '[req]', 'distinguished_name = dn', 'prompt = no', '[dn]', 'CN = localhost',
      '[server_cert]', 'basicConstraints = critical,CA:false',
      'keyUsage = critical,digitalSignature,keyEncipherment',
      'extendedKeyUsage = serverAuth', 'subjectAltName = @alt_names',
      '[alt_names]', 'DNS.1 = localhost', 'IP.1 = 127.0.0.1', '',
    ].join('\n'));
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes',
      '-sha256', '-days', '1', '-config', config, '-extensions', 'server_cert',
      '-keyout', join(directory, 'peer.key'), '-out', join(directory, 'peer.pem')],
    {cwd: directory, stdio: 'pipe', timeout: 12000});
    chmodSync(join(directory, 'peer.key'), 0o600);
    const pem = readFileSync(join(directory, 'peer.pem'));
    server = createServer({key: readFileSync(join(directory, 'peer.key')), cert: pem});
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const status = await new Promise(resolveStatus => {
      const socket = connect({
        host: '127.0.0.1', port: server.address().port,
        servername: 'localhost', ca: pem, rejectUnauthorized: true, timeout: 3000,
      });
      let settled = false;
      function finish(outcome) {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolveStatus(outcome);
      }
      socket.once('secureConnect', () => finish(socket.authorized ? 'VERIFIED' : 'UNAUTHORIZED'));
      socket.once('error', error => {
        const raw = error && error.code;
        finish(typeof raw === 'string' && /^[A-Z][A-Z0-9_]{0,99}$/.test(raw) ?
          raw : 'UNKNOWN_ERROR');
      });
      socket.once('timeout', () => finish('TIMEOUT'));
    });
    t.diagnostic('SAMPLE_SELFSIGNED_LEAF_PIN_' + status);
    assert.equal(status, 'VERIFIED', 'Even an exact trusted leaf must pass strict Node TLS verification');
  } finally {
    if (server) await new Promise(resolveClosed => server.close(resolveClosed));
    rmSync(directory, {recursive: true, force: true});
  }
});
