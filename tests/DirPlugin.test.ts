import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import DirPlugin from '../plugins/command-dir/index.js';
import { DirCommand } from '../plugins/command-dir/DirCommand.js';
import type { DirectoryEntry } from '../plugins/command-dir/DirectoryReader.js';
import type { Command } from '../src/api/Command.js';

test('dir groups and sorts hidden and ordinary names identically for shuffled adapter output', async () => {
  const entries: readonly DirectoryEntry[] = Object.freeze([
    { kind: 'file', name: 'z.txt' }, { kind: 'directory', name: 'docs' },
    { kind: 'directory', name: '.' }, { kind: 'file', name: '.env' },
    { kind: 'directory', name: '..' }, { kind: 'directory', name: '.hidden' },
    { kind: 'file', name: 'A.txt' }, { kind: 'directory', name: 'assets' },
    { kind: 'file', name: 'a a' },
  ]);
  let reversed = false;
  const command = new DirCommand({
    cwd: () => '/work',
    async read(path) {
      assert.equal(path, '/work');
      return reversed ? [...entries].reverse() : entries;
    },
  });
  const expected = [
    '[DIR]  .hidden', '[DIR]  assets', '[DIR]  docs',
    '[FILE]  .env', '[FILE]  A.txt', '[FILE]  a a', '[FILE]  z.txt',
  ];
  assert.deepEqual(await command.execute([]), expected);
  reversed = true;
  assert.deepEqual(await command.execute([]), expected);
});

test('dir rejects arguments before accessing the adapter, and handles an empty directory', async () => {
  let calls = 0;
  const command = new DirCommand({ cwd() { calls++; return '/work'; }, read: async () => [] });
  await assert.rejects(command.execute(['other']), { message: 'usage: dir' });
  assert.equal(calls, 0);
  assert.deepEqual(await command.execute([]), ['(empty directory)']);
  assert.equal(calls, 1);
});

test('dir reports the attempted path on failure and can be retried on the same instance', async () => {
  let fail = true;
  const command = new DirCommand({
    cwd: () => '/work space/测试',
    async read() {
      if (fail) throw new Error('EACCES');
      return [{ kind: 'file', name: 'recovered.txt' }];
    },
  });
  await assert.rejects(command.execute([]), { message: 'cannot read directory: /work space/测试' });
  fail = false;
  assert.deepEqual(await command.execute([]), ['[FILE]  recovered.txt']);
});

test('dir uses the process cwd at execution, reads one level and skips symlinks via the Node adapter', async () => {
  const commands: Command[] = [];
  new DirPlugin().activate({ registerCommand(command) { commands.push(command); } });
  assert.deepEqual(commands.map(item => item.name), ['dir']);
  const command = commands[0]!;
  assert.equal(command.helpLines()[0], '  dir');

  const previous = process.cwd();
  const tmp = await mkdtemp(join(tmpdir(), 'svg directory '));
  try {
    process.chdir(tmp);
    const cwd = process.cwd();
    assert.deepEqual(await command.execute([]), ['(empty directory)']);
    await mkdir(join(tmp, 'docs'));
    await mkdir(join(tmp, '.hidden'));
    await writeFile(join(tmp, 'docs', 'child.txt'), '');
    await writeFile(join(tmp, 'demo.svg'), '');
    await writeFile(join(tmp, '.env'), '');
    if (process.platform !== 'win32') {
      await symlink('docs', join(tmp, 'linked-folder'));
      await symlink('missing.svg', join(tmp, 'dangling'));
    }
    const expected = ['[DIR]  .hidden', '[DIR]  docs', '[FILE]  .env', '[FILE]  demo.svg'];
    assert.deepEqual(await command.execute([]), expected);
    assert.deepEqual(await command.execute([]), expected);
    assert.equal(process.cwd(), cwd);
  } finally {
    process.chdir(previous);
    await rm(tmp, { recursive: true, force: true });
  }
});
