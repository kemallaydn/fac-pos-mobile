/* eslint-env es2022, node */
import assert from 'node:assert/strict';
import {X509Certificate} from 'node:crypto';
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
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
  // Exact ephemeral self-signed SAMPLE leaf pin: a valid strict TLS peer
  // without relying on a Mac runner's broken synthetic CA chain handling.
  // The untrusted child does not receive the pin and must reject the peer.
  const config = join(directory, 'sample-openssl.cnf');
  writeFileSync(config, [
    '[req]', 'distinguished_name = dn', 'prompt = no', '[dn]', 'CN = localhost',
    '[server_cert]', 'basicConstraints = critical,CA:false',
    'keyUsage = critical,digitalSignature,keyEncipherment',
    'extendedKeyUsage = serverAuth', 'subjectAltName = @alt_names',
    '[alt_names]', 'DNS.1 = localhost', 'IP.1 = 127.0.0.1', '',
  ].join('\n'));
  function openssl(args) {
    try {
      execFileSync('openssl', args, {cwd: directory, stdio: 'pipe', timeout: 20000});
    } catch (error) {
      throw new Error('OpenSSL certificate setup failed (' +
        (error.code ?? error.status) + '). Strict TLS verification is required.');
    }
  }
  openssl(['version']);
  openssl(['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '1',
    '-config', config, '-extensions', 'server_cert', '-keyout', 'server.key',
    '-out', 'server.pem']);
  // The trust file contains the exact public leaf, never a private key.
  // No system or parent-process trust store is changed.
  writeFileSync(join(directory, 'trust.pem'), readFileSync(join(directory, 'server.pem')));
  const leaf = new X509Certificate(readFileSync(join(directory, 'server.pem')));
  assert.equal(leaf.ca, false, 'Pinned SAMPLE peer must not be a CA');
  assert.equal(leaf.issuer, leaf.subject, 'Pinned peer must be self-signed');
  assert.equal(leaf.verify(leaf.publicKey), true, 'Invalid SAMPLE self-signature');
  assert.ok(leaf.checkHost('localhost'), 'Invalid SAMPLE hostname');
  assert.equal(leaf.checkIP('127.0.0.1'), '127.0.0.1', 'Invalid SAMPLE IP SAN');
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
      // Trust precisely the throwaway self-signed leaf for the trusted child.
      // Keep certificate verification enabled. Untrusted receives no pin.
      delete env.NODE_USE_SYSTEM_CA;
      delete env.SSL_CERT_FILE;
      delete env.SSL_CERT_DIR;
      const nodeArgs = [];
      if (mode === 'trusted') {
        env.NODE_EXTRA_CA_CERTS = join(directory, 'trust.pem');
        env.SSL_CERT_FILE = join(directory, 'trust.pem');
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
