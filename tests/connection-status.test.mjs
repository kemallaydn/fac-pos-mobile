import test from 'node:test';
import assert from 'node:assert/strict';
import {PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';
import {
  classifyPingError,
  describeConnectionStage,
} from '../src/features/connectivity/connectionStatus.ts';

test('ping errors are not mistaken for approved financial transactions', () => {
  assert.equal(classifyPingError(new PosApiFailure('CONFIGURATION')), 'invalid-url');
  assert.equal(classifyPingError(new PosApiFailure('TIMEOUT')), 'timeout');
  assert.equal(classifyPingError(new PosApiFailure('NETWORK_UNAVAILABLE')), 'unreachable');
  assert.equal(classifyPingError(new PosApiFailure('UNAUTHORIZED', 401)), 'unexpected');
  assert.equal(classifyPingError(new PosApiFailure('INVALID_RESPONSE')), 'unexpected');
  assert.equal(classifyPingError(new Error('untrusted')), 'unexpected');
});

test('ping successes are process-only and never claim provider or POS readiness', () => {
  const success = describeConnectionStage('process-reachable');
  assert.match(success.detail, /Ping/);
  assert.match(success.detail, /banka/);
  assert.match(success.detail, /olduğu anlamına gelmez/);
  const uncertain = describeConnectionStage('timeout');
  assert.match(uncertain.detail, /bilinmiyor/);
});

test('each connection state has an accessible nonempty human message', () => {
  const stages = [
    'idle', 'checking', 'process-reachable', 'invalid-url', 'timeout',
    'unreachable', 'unexpected',
  ];
  for (const stage of stages) {
    const message = describeConnectionStage(stage);
    assert.ok(message.title.length >= 7);
    assert.ok(message.detail.length >= 10);
    assert.equal(Object.keys(message).length, 2);
  }
});
