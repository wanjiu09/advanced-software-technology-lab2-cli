import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PluginContext } from '../src/api/Plugin.js';
import { PluginRegistry } from '../src/core/PluginRegistry.js';

const noTree = (): never => { throw new Error('no editor'); };
const command = (name: string) => ({ name, helpLines: () => [name], execute: () => [name] });
const declared = { name: 'unit', contributes: {
  shapes: ['unit'], commands: ['unit'], decorators: ['unit'], attributes: ['unit'],
} };
function registerAll(ctx: PluginContext): void {
  ctx.registerShape({ name: 'unit', parameters: () => ({}), create: noTree, read: noTree });
  ctx.registerCommand(command('unit'));
  ctx.registerDecorator({ name: 'unit', labels: () => () => '*' });
  ctx.registerAttribute({ name: 'unit', handles: () => true, apply: () => {} });
}

test('the four independent namespaces are empty initially and commit as a single batch', async () => {
  const registry = new PluginRegistry(noTree);
  const empty = registry.snapshot();
  assert.deepEqual(empty, { shapes: [], commands: [], decorators: [], attributes: [] });
  let leaked: PluginContext | undefined;
  await registry.install(declared, { activate(ctx) {
    leaked = ctx;
    registerAll(ctx);
    assert.deepEqual(registry.snapshot(), empty);
  } });
  for (const entries of Object.values(registry.snapshot())) assert.equal(entries[0]?.name, 'unit');
  assert.throws(() => leaked!.registerCommand(command('late')), /registration closed/);
  assert.equal(registry.snapshot().commands.length, 1);
});

test('mismatch of categories or late activation failure rolls back all four namespaces', async () => {
  const registry = new PluginRegistry(noTree);
  const old = registry.snapshot();
  await assert.rejects(registry.install({ name: 'wrong', contributes: { commands: ['unit'] } },
    { activate: registerAll }), /plugin manifest mismatch: wrong/);
  assert.deepEqual(registry.snapshot(), old);
  await assert.rejects(registry.install(declared, { async activate(ctx) {
    registerAll(ctx);
    await Promise.resolve();
    throw new Error('stop');
  } }), /plugin failed to activate: unit \(stop\)/);
  assert.deepEqual(registry.snapshot(), old);
  await registry.install(declared, { activate: registerAll });
  await assert.rejects(registry.install(declared, { activate: registerAll }), /duplicate registration: shapes\/unit/);
  assert.equal(registry.snapshot().attributes.length, 1);
});

test('catching a duplicate locally cannot turn a rejected batch into a partial success', async () => {
  const registry = new PluginRegistry(noTree, ['commands/read']);
  for (const name of ['read', 'new']) {
    await assert.rejects(registry.install({ name, contributes: { commands: ['new'] } }, { activate(ctx) {
      ctx.registerCommand(command('new'));
      assert.throws(() => ctx.registerCommand(command(name)), /duplicate/);
    } }), { message: 'duplicate registration: commands/' + name });
    assert.deepEqual(registry.snapshot().commands, []);
  }
});

test('malformed provider methods fail at registration, with the plug-in name', async () => {
  const registry = new PluginRegistry(noTree);
  await assert.rejects(registry.install(declared, { activate(ctx) {
    ctx.registerCommand(command('unit'));
    ctx.registerDecorator({ name: 'invalid' } as never);
  } }), /plugin failed to activate: unit \(invalid registration: decorators\/invalid\)/);
  assert.deepEqual(registry.snapshot().commands, []);
});

test('names stay fixed after registration, including across asynchronous installations', async () => {
  const registry = new PluginRegistry(noTree, ['commands/help']);
  const manifest = { name: 'probe', contributes: { commands: ['probe'] } };
  const entry = command('probe');
  await assert.rejects(registry.install(manifest, { activate(ctx) {
    ctx.registerCommand(entry);
    entry.name = 'help';
  } }), /plugin failed to activate: probe/);
  assert.deepEqual(registry.snapshot().commands, []);
  const run = () => registry.install(manifest, { async activate(ctx) {
    ctx.registerCommand(command('probe'));
    await Promise.resolve();
  } });
  const results = await Promise.allSettled([run(), run()]);
  assert.deepEqual(results.map(r => r.status), ['fulfilled', 'rejected']);
  assert.equal(registry.snapshot().commands.length, 1);
});
