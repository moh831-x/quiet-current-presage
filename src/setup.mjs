import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const nativeNames = { darwin: 'libsmartspectra_capi.dylib', linux: 'libsmartspectra_capi.so', win32: 'smartspectra_capi.dll' };

// Resolve/read package metadata only. Do not import the SDK, load native code,
// authenticate, download anything, or inspect/print credential contents.
export function inspectSetup({ version = process.versions.node, platform = process.platform, arch = process.arch,
  env = process.env, resolve = require.resolve, read = readFileSync, exists = existsSync } = {}) {
  const [major, minor] = version.split('.').map(Number);
  const nodeReady = major > 22 || (major === 22 && minor >= 12);
  const packageReady = (name, expected) => {
    try { return JSON.parse(read(resolve(`${name}/package.json`), 'utf8')).version === expected; }
    catch { return false; }
  };
  const sdkReady = packageReady('@smartspectra/node-sdk', '3.5.0');
  const electronReady = packageReady('electron', '45.7.0');
  const supported = ['darwin-arm64', 'linux-x64', 'linux-arm64', 'win32-x64'].includes(`${platform}-${arch}`);
  let nativeReady = false;
  try {
    const manifest = resolve(`@smartspectra/node-sdk-${platform}-${arch}/package.json`);
    nativeReady = supported && packageReady(`@smartspectra/node-sdk-${platform}-${arch}`, '3.5.0')
      && exists(join(dirname(manifest), nativeNames[platform]));
  } catch { /* A missing/unsupported runtime is a bounded result, not a raw error. */ }
  const override = Boolean(env.SMARTSPECTRA_CAPI_PATH);
  return {
    localDependenciesReady: nodeReady && sdkReady && electronReady && nativeReady && !override,
    node: nodeReady ? 'supported' : 'requires-22.12-or-newer',
    sdk: sdkReady ? 'pinned-package-installed' : 'missing-or-version-mismatch',
    electron: electronReady ? 'pinned-package-installed' : 'missing-or-version-mismatch',
    nativeRuntime: override ? 'custom-override-not-checked' : nativeReady ? 'packaged-library-present' : 'missing-or-unsupported',
    apiKey: typeof env.PRESAGE_API_KEY === 'string' && env.PRESAGE_API_KEY.trim()
      ? 'configured-in-environment' : 'enter-in-desktop-password-field',
    camera: 'not-checked', authentication: 'not-checked', freeCredits: 'not-checked',
    liveDemo: 'pending'
  };
}
