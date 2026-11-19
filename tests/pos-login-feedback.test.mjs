import test from 'node:test';
import assert from 'node:assert/strict';
import {describeSignInFailure} from '../src/features/session/describeSignInFailure.ts';
import {PosApiFailure} from '../src/infrastructure/http/PosApiClient.ts';

test('rate-limited 429 requests show neutral retry guidance without account enumeration', () => {
  const text = describeSignInFailure(new PosApiFailure('HTTP_ERROR', 429));
  assert.match(text, /fazla giriş denemesi/);
  assert.match(text, /sonra yeniden dene/);
  assert.doesNotMatch(text, /şifre yanlış|hesap mevcut/);
});

test('503 covers disabled feature, limiter config and DB failures without guessing cause', () => {
  const text = describeSignInFailure(new PosApiFailure('HTTP_ERROR', 503));
  assert.match(text, /giriş servisi/);
  assert.match(text, /kullanılamıyor/);
  assert.doesNotMatch(text, /henüz etkinleştirilmemiş|şifre|veritabanı|HMAC/);
});

test('existing error boundaries and uncertain network responses remain distinct', () => {
  assert.match(describeSignInFailure(new PosApiFailure('UNAUTHORIZED', 401)), /doğrulanamadı/);
  assert.match(describeSignInFailure(new PosApiFailure('FORBIDDEN', 403)), /POS kullanıcı erişimi/);
  assert.match(describeSignInFailure(new PosApiFailure('CONFIGURATION')), /HTTPS/);
  assert.match(describeSignInFailure(new PosApiFailure('INVALID_RESPONSE')), /geçersiz/);
  assert.match(describeSignInFailure(new PosApiFailure('NETWORK_UNAVAILABLE')), /oluşturulmuş olabileceği/);
  assert.match(describeSignInFailure(new PosApiFailure('TIMEOUT')), /oluşturulmuş olabileceği/);
});

test('unexpected errors never leak exception message, credential or server URL', () => {
  const text = describeSignInFailure(new Error('password secret; https://private.example.test'));
  assert.doesNotMatch(text, /secret|private\.example/);
});
