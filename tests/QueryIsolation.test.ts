import { ShapePresenter } from '../src/cli/ShapePresenter.js';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { DirCommand } from '../plugins/command-dir/DirCommand.js';
import DirPlugin from '../plugins/command-dir/index.js';
import StatsPlugin from '../plugins/command-stats/index.js';
import { ModifiedStar } from '../plugins/tree-star/ModifiedStar.js';
import type { Command } from '../src/api/Command.js';
import { EditorSession } from '../src/application/EditorSession.js';
import { BuiltinCommands } from '../src/builtins/commands/BuiltinCommands.js';
import { BuiltinShapes } from '../src/builtins/shapes/BuiltinShapes.js';
import { CommandInterpreter } from '../src/cli/CommandInterpreter.js';
import { CommandRegistry } from '../src/cli/CommandRegistry.js';
import { CommandTokenizer } from '../src/cli/CommandTokenizer.js';
import { ShapeFactory } from '../src/domain/ShapeFactory.js';
import { SvgCodec } from '../src/infrastructure/SvgCodec.js';
import { SvgFileStorage } from '../src/infrastructure/SvgFileStorage.js';

function editor(denyDirectory = false) {
  const factory = new ShapeFactory(new BuiltinShapes().providers());
  const storage = new SvgFileStorage(new SvgCodec(factory));
  const session = new EditorSession(factory, storage, [new ModifiedStar()]);
  const registry = new CommandRegistry();
  const registerCommand = (command: Command) => registry.register(command);
  new BuiltinCommands().commands(session, registry, new ShapePresenter()).forEach(registerCommand);
  new StatsPlugin().activate({ registerCommand, tree: () => session.tree() });
  if (denyDirectory) {
    registerCommand(new DirCommand({
      cwd: () => process.cwd(),
      async read() { throw new Error('EACCES'); },
    }));
  } else {
    new DirPlugin().activate({ registerCommand });
  }
  const interpreter = new CommandInterpreter(new CommandTokenizer(), registry);
  return { session, run: (line: string) => interpreter.execute(line) };
}

const listing = ['[DIR]  library', '[FILE]  .hidden'];

for (const query of ['dir', 'denied dir', 'stats'] as const) {
  test(`${query} preserves the working directory, document, save point and both history branches`, async () => {
    const previous = process.cwd();
    const tmp = await mkdtemp(join(tmpdir(), 'svg query '));
    try {
      process.chdir(tmp);
      const cwd = process.cwd();
      await mkdir('library');
      await writeFile('.hidden', '');
      const { session, run } = editor(query === 'denied dir');
      const expected = query === 'denied dir' ? [`error: cannot read directory: ${cwd}`] : listing;
      assert.deepEqual(await run('dir'), expected);
      assert.deepEqual(await run('init'), ['canvas 800x600 created']);
      await run('create rect r 0 0 10 20 blue');

      const path = 'library/scene.svg';
      assert.deepEqual(await run('save ' + path), [`saved to ${path} (1 elements)`]);
      assert.equal(process.cwd(), cwd);
      assert.deepEqual(await run('dir'), expected);
      assert.deepEqual(await run('read ' + path), [`read ${path} (1 elements)`]);
      assert.equal(process.cwd(), cwd);
      assert.deepEqual(await run('dir'), expected);
      const saved = session.tree();
      const clean = await run('tree');
      assert.equal(clean.some(line => line.endsWith(' *')), false);

      await run('move r 2 3');
      const moved = session.tree();
      await run('set r fill red');
      const red = session.tree();
      assert.notDeepEqual(moved, saved);
      assert.notDeepEqual(red, moved);
      session.undo();
      assert.deepEqual(session.tree(), moved);
      const dirty = await run('tree');
      assert.equal(dirty.filter(line => line.endsWith(' *')).length, 2);

      // The move is still undoable and the color edit is waiting on the redo stack.
      if (query === 'stats') assert.deepEqual(await run('stats'), ['rect: 1  (total 1, containers 0)']);
      else assert.deepEqual(await run('dir'), expected);
      assert.equal(process.cwd(), cwd);
      assert.deepEqual(session.tree(), moved);
      assert.deepEqual(await run('tree'), dirty);

      session.undo();
      assert.deepEqual(session.tree(), saved);
      assert.deepEqual(await run('tree'), clean);
      session.redo();
      assert.deepEqual(session.tree(), moved);
      assert.deepEqual(await run('tree'), dirty);
      session.redo();
      assert.deepEqual(session.tree(), red);
      assert.throws(() => session.redo(), { message: 'nothing to redo' });
    } finally {
      process.chdir(previous);
      await rm(tmp, { recursive: true, force: true });
    }
  });
}
