import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const cli = resolve('dist/bootstrap/main.js');
const fixtures = resolve('doc/transcript');
const config = resolve('plugins.config.json');

function run(cwd: string, args: string[], input: string | Buffer): Buffer {
  const result = spawnSync(process.execPath, [cli, ...args], { input, cwd, timeout: 10000 });
  assert.equal(result.status, 0, result.stderr.toString());
  assert.equal(result.stderr.length, 0, result.stderr.toString());
  return result.stdout;
}

for (const scenario of ['cli-1', 'cli-1-enabled', 'help', 'optional-off', 'cli-box', 'cli-plugins']) {
  const name = scenario === 'cli-1-enabled' ? 'cli-1' : scenario;
  test(`code and config have identical bytes: ${scenario}`, t => {
    const cwd = mkdtempSync(join(tmpdir(), 'svg-replay-'));
    t.after(() => rmSync(cwd, {recursive: true, force: true}));
    const off = ['cli-1', 'help', 'optional-off'].includes(scenario);
    const input = readFileSync(join(fixtures, name + '.txt'));
    assert.doesNotMatch(input.toString(), /^svg>/mu);
    if (name === 'cli-1') copyFileSync(join(fixtures, 'other.svg'), join(cwd, 'other.svg'));
    if (name === 'cli-plugins') {
      for (const dir of ['docs', 'plugins']) mkdirSync(join(cwd, dir));
      for (const file of ['docs/nested.txt', '.env.example', 'demo.svg', 'package.json']) writeFileSync(join(cwd, file), '');
    }
    const before = readdirSync(cwd);
    const saved = name === 'cli-1' ? 'demo' : name === 'cli-box' ? 'flowchart-box' : undefined;
    const capture = (args: string[]) => {
      const output = run(cwd, args, input);
      if (saved) {
        const path = join(cwd, saved + '.svg');
        assert.deepEqual(readFileSync(path), readFileSync(join(fixtures, saved + '.expected.svg')));
        rmSync(path);
      }
      assert.deepEqual(readdirSync(cwd), before);
      return output;
    };
    const code = capture(off ? ['--no-plugins'] : []);
    const configured = capture(['--config', off ? join(fixtures, 'empty.config.json') : config]);
    assert.deepEqual(code, configured);
    assert.deepEqual(code, readFileSync(join(fixtures, scenario + '.expected.stdout')));
  });
}

test('Phase 1 version B without star preserves the example labels and saves eight elements', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'box-'));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  const bytes = run(cwd, ['--config', join(fixtures,'box.config.json')], readFileSync(join(fixtures,'cli-box.txt')));
  assert.deepEqual(bytes, readFileSync(join(fixtures,'box-plain.expected.stdout')));
  assert.deepEqual(readFileSync(join(cwd,'flowchart-box.svg')), readFileSync(join(fixtures,'flowchart-box.expected.svg')));
});

test('help and lookup reflect independent optional commands, including enabled: false', t => {
  const dir = mkdtempSync(join(tmpdir(), 'switch-'));
  const cwd = join(dir,'empty');
  mkdirSync(cwd);
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const file = join(dir, 'config.json');
  for (const enabled of ['stats', 'dir']) {
    const other = enabled === 'dir' ? 'stats' : 'dir';
    const plugins = ['stats', 'dir'].map(name => ({
      module: resolve('dist/plugins/command-' + name), enabled: name === enabled,
    }));
    writeFileSync(file, JSON.stringify({ plugins }));
    const text = run(cwd, ['--config', file], 'help\ninit\nstats\ndir\n').toString();
    assert.ok(text.includes('\n  ' + enabled + '\n'));
    assert.ok(!text.includes('\n  ' + other + '\n'));
    assert.ok(text.includes('error: unknown command: ' + other));
    assert.ok(text.includes(enabled === 'stats' ? '(total 0, containers 0)' : '(empty directory)'));
  }
});

test('editing a saved box marks the correct path, undo clears stars, redo and read reset work', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'dirty-'));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  const input = ['init', 'create g frame','create box a 5 10 80 40 "A" in frame','save scene.svg',
    'tree','set a label "B"', 'tree','undo','tree','redo','tree','read scene.svg','tree',''].join('\n');
  const a = run(cwd, [], input);
  const b = run(cwd, ['--config',config], input);
  assert.deepEqual(a,b);
  const trees = a.toString().split('svg> ').filter(part => part.startsWith('svg ('));
  assert.equal(trees.length, 5);
  assert.equal(trees[0], trees[2]);
  assert.equal(trees[2], trees[4]);
  assert.equal(trees[1], trees[3]);
  assert.ok(!trees[0]!.includes('*'));
  assert.deepEqual(trees[1]!.split('\n').filter(line => line.endsWith('*')), [
    'svg (800x600) *', '└── g#frame *', '    └── g#a (box) *', '        └── text#a-label (25,35) "B" *',
  ]);
});
