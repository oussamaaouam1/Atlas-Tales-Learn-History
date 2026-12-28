import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const { addNinjaJobPools } = require('./withNinjaJobPools.js') as {
  addNinjaJobPools: (contents: string, size: number) => string;
};

const ROOT = "rootProject.name = 'Atlas Tales'\ninclude ':app'\n";

describe('addNinjaJobPools', () => {
  it('appends a CMake job pool for every Android library and the app', () => {
    const out = addNinjaJobPools(ROOT, 2);
    expect(out.startsWith(ROOT.trimEnd())).toBe(true);
    expect(out).toContain('"-DCMAKE_JOB_POOLS=atlas=2", "-DCMAKE_JOB_POOL_COMPILE=atlas", "-DCMAKE_JOB_POOL_LINK=atlas"');
    expect(out).toContain('["com.android.library", "com.android.application"]');
    expect(out).toContain('gradle.beforeProject');
    expect(out).toContain('finalizeDsl');
  });

  it('is added only once when prebuild runs again', () => {
    const once = addNinjaJobPools(ROOT, 2);
    expect(addNinjaJobPools(once, 2)).toBe(once);
  });

  it('uses the requested pool size', () => {
    expect(addNinjaJobPools(ROOT, 3)).toContain('atlas=3');
  });
});
