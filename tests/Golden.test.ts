import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const entry = fileURLToPath(new URL('../src/bootstrap/main.js', import.meta.url));
const fixtures = resolve('doc/transcript');

for (const name of ['cli-1', 'help', 'optional-off']) {
  test(`final byte-for-byte: ${name}`, () => {
    const cwd = mkdtempSync(join(tmpdir(), 'svg-golden-'));
    try {
      copyFileSync(join(fixtures, 'other.svg'), join(cwd, 'other.svg'));
      const input = readFileSync(join(fixtures, name + '.txt'));
      const run = spawnSync(process.execPath, [entry, '--no-plugins'], { cwd, input, timeout: 10000 });
      assert.equal(run.status, 0, run.stderr.toString());
      assert.equal(run.stderr.length, 0);
      assert.deepEqual(run.stdout, readFileSync(join(fixtures, name + '.expected.stdout')));
      if (name === 'cli-1') {
        assert.deepEqual(readFileSync(join(cwd, 'demo.svg')), readFileSync(join(fixtures, 'demo.expected.svg')));
      }
    } finally { rmSync(cwd, { recursive: true, force: true }); }
  });
}
