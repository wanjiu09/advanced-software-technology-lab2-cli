import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PluginRegistry } from '../src/core/PluginRegistry.js';
import { PluginLoader } from '../src/host/loader/PluginLoader.js';
import { CliApplication } from '../src/bootstrap/CliApplication.js';
import { PassThrough, Readable } from 'node:stream';

const working = `export default class Plugin {
  activate(ctx, options) {
    ctx.registerCommand({name:'ok',execute(){return [options.value]},helpLines(){return ['  ok']}});
  }
}`;

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'loader space-'));
  const config = join(root, 'settings.json');
  const messages: string[] = [];
  const registry = new PluginRegistry(() => { throw new Error('unavailable'); }, ['commands/help']);
  const loader = new PluginLoader(registry, line => messages.push(line));
  return {
    root, config, messages, registry, loader,
    plugin(dir: string, name: string, source: string, commands: string[] = []) {
      const folder = join(root, dir);
      mkdirSync(folder, { recursive: true });
      writeFileSync(join(folder, 'package.json'), JSON.stringify({
        name, type: 'module', main: './index.js', exports: { import: './index.js' }, contributes: { commands },
      }));
      const entry = join(folder, 'index.js');
      writeFileSync(entry, source);
      return pathToFileURL(entry);
    },
    close() { rmSync(root, { recursive: true, force: true }); },
  };
}

test('config resolves paths against the file, handles all failure paths, then loads a package by name', async t => {
  const f = fixture(); t.after(f.close);
  f.plugin('empty', 'empty', 'export const other = 1;');
  f.plugin('wrong', 'wrong', working, ['announced']);
  f.plugin('throws', 'broken', working.replace('  }', "    throw Error('late');\n  }"), ['ok']);
  f.plugin('duplicate', 'dup', working.replace('  }', "    ctx.registerCommand({name:'help', execute(){},helpLines(){}});\n  }"), ['ok', 'help']);
  f.plugin('dependency', 'needs-module', "import './missing.js';");
  f.plugin('syntax', 'invalid-js', 'export default class {');
  f.plugin('node_modules/@local/working', '@local/working', working, ['ok']);
  f.plugin('extra', 'after', working.replace("'ok'", "'last'"), ['last']);
  writeFileSync(f.config, JSON.stringify({ plugins: [
    { module: './disabled', enabled: false },
    ...['missing', 'empty', 'wrong', 'throws', 'duplicate', 'dependency', 'syntax'].map(name => ({ module: './' + name })),
    { module: '@local/working', options: { value: 'passed' } },
    { module: '@local/working' }, { module: './extra/index.js' },
  ] }));
  await f.loader.config(f.config);
  assert.deepEqual(f.messages.slice(0, 5), [
    'error: plugin not found: ./missing',
    'error: plugin has no default export: ./empty',
    'error: plugin manifest mismatch: wrong (declared: commands/announced, registered: commands/ok)',
    'error: plugin failed to activate: broken (late)',
    'error: duplicate registration: commands/help',
  ]);
  assert.match(f.messages[5]!, /^error: plugin failed to activate: needs-module .*missing.js/);
  assert.match(f.messages[6]!, /^error: plugin failed to activate: invalid-js /);
  assert.equal(f.messages[7], 'error: duplicate registration: commands/ok');
  assert.equal(f.messages.length, 8);
  const commands = f.registry.snapshot().commands;
  assert.deepEqual(commands.map(c => c.name), ['ok', 'last']);
  assert.deepEqual(await commands[0]!.execute([]), ['passed']);
});

test('code assembly validates the same package.json and rolls back on mismatch', async t => {
  const f = fixture(); t.after(f.close);
  const wrong = f.plugin('wrong', 'wrong', working, ['bad']);
  const good = f.plugin('good', 'good', working, ['ok']);
  await f.loader.code(wrong, () => import(wrong.href));
  await f.loader.code(good, () => import(good.href), { value: 'via code' });
  assert.deepEqual(f.messages, ['error: plugin manifest mismatch: wrong (declared: commands/bad, registered: commands/ok)']);
  assert.deepEqual(await f.registry.snapshot().commands[0]!.execute([]), ['via code']);
});

test('invalid configuration never evaluates an earlier module and the editor still starts', async t => {
  const f = fixture(); t.after(f.close);
  for (const raw of ['{', 'null', '{}', '{"plugins":0}', '{"plugins":[null]}',
    '{"plugins":[{"module":"   "}]}', '{"plugins":[{"module":"first"},{"module":1}]}',
    '{"plugins":[{"module":"first","options":[]}]}','{"plugins":[{"module":"first","enabled":0}]}']) {
    writeFileSync(f.config, raw);
    await f.loader.config(f.config);
    assert.deepEqual(f.messages.splice(0), ['error: invalid plugin config']);
  }
  const app = new CliApplication();
  await app.configure(['--config', f.config], error => f.messages.push(error));
  const out = new PassThrough();
  await app.createRepl(Readable.from(['init\ncreate rect r 0 0 1 1\n']), out).run();
  assert.match(out.read().toString(), /rect#r created/);
  assert.deepEqual(f.messages, ['error: invalid plugin config']);
});

test('missing package entry, non-string failures and nested ESM boundaries are isolated', async t => {
  const f = fixture(); t.after(f.close);
  f.plugin('missing', 'missing', working, ['ok']);
  rmSync(join(f.root, 'missing/index.js'));
  f.plugin('evaluation', 'evaluation', 'throw Object.create(null)');
  f.plugin('activate', 'activate', 'export default {activate(){throw Object.create(null)}}');
  const pkg = join(f.root, 'node_modules/esm-probe');
  mkdirSync(join(pkg,'esm'), { recursive: true });
  writeFileSync(join(pkg,'package.json'), JSON.stringify({
    name: 'esm-probe', exports: { import: './esm/start.js' }, contributes: { commands: ['ok'] },
  }));
  writeFileSync(join(pkg,'esm/package.json'), '{"type":"module"}');
  writeFileSync(join(pkg,'esm/start.js'), working);
  const plugins = ['./missing','./evaluation','./activate','esm-probe'].map(module => ({ module }));
  writeFileSync(f.config, JSON.stringify({ plugins }));
  await f.loader.config(f.config);
  assert.deepEqual(f.messages, [
    'error: plugin not found: ./missing',
    'error: plugin failed to activate: evaluation (unknown error)',
    'error: plugin failed to activate: activate (unknown error)',
  ]);
  assert.deepEqual(f.registry.snapshot().commands.map(c => c.name), ['ok']);
});

test('code assembly distinguishes a missing entry from a missing dependency and continues', async t => {
  const f = fixture(); t.after(f.close);
  const absent = join(f.root, 'absent/index.js');
  const broken = f.plugin('needs-module', 'needs-module', "import './missing.js';");
  const good = f.plugin('working', 'working', working, ['ok']);
  await f.loader.code(pathToFileURL(absent), () => { throw new Error('must not evaluate'); });
  await f.loader.code(broken, () => import(broken.href));
  await f.loader.code(good, () => import(good.href));
  assert.equal(f.messages.length, 2);
  assert.equal(f.messages[0], 'error: plugin not found: ' + absent);
  assert.match(f.messages[1]!, /^error: plugin failed to activate: needs-module .*missing.js/);
  assert.deepEqual(f.registry.snapshot().commands.map(command => command.name), ['ok']);
});
