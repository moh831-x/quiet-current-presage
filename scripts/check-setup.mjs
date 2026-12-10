import { inspectSetup } from '../src/setup.mjs';
const result = inspectSetup();
console.log(JSON.stringify(result, null, 2));
process.exitCode = result.localDependenciesReady ? 0 : 1;
