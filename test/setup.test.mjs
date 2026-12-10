import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectSetup } from '../src/setup.mjs';

const installed = { version: '24.19.0', platform: 'darwin', arch: 'arm64', env: {},
  resolve: name => `/synthetic/${name}`,
  read: path => JSON.stringify({ version: path.includes('/electron/') ? '45.7.0' : '3.5.0' }), exists: () => true };

test('setup checks package metadata without authenticating or claiming live readiness', () => {
  const result = inspectSetup(installed);
  assert.equal(result.localDependenciesReady, true);
  assert.equal(result.apiKey, 'enter-in-desktop-password-field');
  assert.equal(result.camera, 'not-checked'); assert.equal(result.authentication, 'not-checked');
  assert.equal(result.liveDemo, 'pending');
});
test('missing packages, old Node and runtime overrides are bounded, secret-free results', () => {
  const secret = 'synthetic-secret-and-private-path';
  const result = inspectSetup({ ...installed, env: { PRESAGE_API_KEY: secret, SMARTSPECTRA_CAPI_PATH: secret },
    resolve: () => { throw new Error(secret); } });
  assert.equal(result.localDependenciesReady, false); assert.equal(result.apiKey, 'configured-in-environment');
  assert.equal(result.nativeRuntime, 'custom-override-not-checked');
  assert.equal(JSON.stringify(result).includes(secret), false);
  assert.equal(inspectSetup({ ...installed, version: '22.11.0' }).localDependenciesReady, false);
  assert.equal(inspectSetup({ ...installed, platform: 'darwin', arch: 'x64' }).localDependenciesReady, false);
});
