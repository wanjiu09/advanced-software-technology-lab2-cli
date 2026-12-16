import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const temp = mkdtempSync(join(tmpdir(), 'svg-final-'));
const ref = execFileSync('git', ['rev-parse', '--verify', 'final^{commit}'], {encoding: 'utf8'}).trim();
const fixtures = resolve('doc/transcript');
try {
  const paths = execFileSync('git', ['ls-tree', '-r', '--name-only', ref, '--', 'src', 'package.json',
    'tsconfig.json', 'tsconfig.build.json'], {encoding: 'utf8'}).trim().split('\n');
  for (const file of paths) {
    mkdirSync(join(temp, dirname(file)), {recursive: true});
    writeFileSync(join(temp, file), execFileSync('git', ['show', ref + ':' + file]));
  }
  symlinkSync(resolve('node_modules'), join(temp, 'node_modules'), 'junction');
  execFileSync(process.execPath, [resolve('node_modules/typescript/bin/tsc'), '-p', 'tsconfig.build.json'], { cwd: temp });
  for (const name of ['cli-1', 'help', 'optional-off']) {
    const cwd = join(temp, name);
    mkdirSync(cwd);
    copyFileSync(join(fixtures, 'other.svg'), join(cwd, 'other.svg'));
    const input = readFileSync(join(fixtures, name + '.txt'));
    const bytes = execFileSync(process.execPath, [join(temp, 'dist/bootstrap/main.js')], { cwd, input });
    assert.deepEqual(bytes, readFileSync(join(fixtures, name + '.expected.stdout')));
    if (name === 'cli-1') assert.deepEqual(readFileSync(join(cwd, 'demo.svg')), readFileSync(join(fixtures, 'demo.expected.svg')));
    console.log('final', ref.slice(0, 12), name, bytes.length, 'bytes OK');
  }
} finally { rmSync(temp, {recursive: true, force: true}); }
