import { ShapePresenter } from '../src/cli/ShapePresenter.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Command } from '../src/api/Command.js';
import { EditorSession } from '../src/application/EditorSession.js';
import { BuiltinCommands } from '../src/builtins/commands/BuiltinCommands.js';
import { BuiltinShapes } from '../src/builtins/shapes/BuiltinShapes.js';
import { CommandInterpreter } from '../src/cli/CommandInterpreter.js';
import { CommandRegistry } from '../src/cli/CommandRegistry.js';
import { CommandTokenizer } from '../src/cli/CommandTokenizer.js';
import { ShapeFactory } from '../src/domain/ShapeFactory.js';

test('built-in registrations agree with reserved names and help follows late additions', async () => {
  const session = new EditorSession(new ShapeFactory(new BuiltinShapes().providers()));
  const registry = new CommandRegistry();
  for (const command of new BuiltinCommands().commands(session, registry, new ShapePresenter())) registry.register(command);
  assert.equal(registry.names().length, 19);
  assert.deepEqual(registry.names(), BuiltinCommands.names());
  const interpreter = new CommandInterpreter(new CommandTokenizer(), registry);
  const original = await interpreter.execute('help');
  assert.equal(original[0], 'Commands (available: init, read, save, canvas, create, move, scale, set, delete, group, ungroup, addto, front, back, undo, redo, tree, show, help):');
  assert.deepEqual(await interpreter.execute('echo x'), ['error: unknown command: echo']);
  registry.register({ name: 'echo', helpLines: () => ['  echo <word>'], execute: args => args });
  const updated = await interpreter.execute('help');
  assert.equal(updated[0], original[0]!.replace('help):', 'help, echo):'));
  assert.deepEqual(updated.slice(1, -2), original.slice(1, -1));
  assert.equal(updated.at(-2), '  echo <word>');
  assert.deepEqual(await interpreter.execute('echo "one two"'), ['one two']);
});

test('create help includes provider syntax without dispatching on the provider name', async () => {
  const syntax = 'create demo <id> <size>';
  const demo = {
    name: 'demo', syntax, parameters: () => ({}),
    create(): never { throw new Error('unexpected creation'); },
    read(): never { throw new Error('unexpected read'); },
  };
  const session = new EditorSession(new ShapeFactory([...new BuiltinShapes().providers(), demo]));
  const registry = new CommandRegistry();
  for (const command of new BuiltinCommands().commands(session, registry, new ShapePresenter())) registry.register(command);
  const help = await registry.execute('help', []);
  assert.equal(help.filter(line => line === '  ' + syntax).length, 1);
});

test('a malformed runtime result is reported once and keeps the interpreter usable', async () => {
  const registry = new CommandRegistry();
  registry.register({
    name: 'faulty', execute: async () => [42], helpLines: () => null,
  } as unknown as Command);
  registry.register({ name: 'ok', execute: () => ['done'], helpLines: () => ['  ok'] });
  const interpreter = new CommandInterpreter(new CommandTokenizer(), registry);
  assert.deepEqual(await interpreter.execute('faulty'), ['error: invalid command output: faulty']);
  assert.throws(() => registry.helpLines(), { message: 'invalid command help: faulty' });
  assert.deepEqual(await interpreter.execute('ok'), ['done']);
});
