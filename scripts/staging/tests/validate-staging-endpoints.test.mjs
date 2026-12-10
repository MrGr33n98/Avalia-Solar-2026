import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../validate-staging-endpoints.mjs';

const ok = {
  ISOLATION_CONFIRMED: 'true',
  STAGING_API_URL: 'https://api.staging.avaliasolar.com.br/api/v1',
  STAGING_API_BASE_URL: 'https://api.staging.avaliasolar.com.br',
  STAGING_SITE_URL: 'https://staging.avaliasolar.com.br',
};

test('aceita endpoints dedicados de staging', () => assert.equal(validate(ok), true));
test('falha sem variável (sem fallback)', () => assert.throws(() => validate({ ...ok, STAGING_API_URL: '' }), /explicitamente/));
test('falha com host de produção', () =>
  assert.throws(() => validate({ ...ok, STAGING_API_BASE_URL: 'https://api.avaliasolar.com.br' }), /staging/));
test('falha sem confirmação de isolamento', () => assert.throws(() => validate({ ...ok, ISOLATION_CONFIRMED: 'false' })));
test('falha com origens diferentes', () =>
  assert.throws(() => validate({ ...ok, STAGING_API_URL: 'https://api2.staging.avaliasolar.com.br/api/v1' }), /origem/));
