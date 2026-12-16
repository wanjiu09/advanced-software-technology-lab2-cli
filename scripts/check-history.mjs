import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const git = (...args) => execFileSync('git', args, {encoding:'utf8'}).trim();
const tip = git('rev-parse', '--verify', 'p2^{commit}');
const merge = git('rev-list', '--first-parent', '--merges', '-1', 'final..' + tip);
assert.ok(merge, 'Missing assembly merge between final and p2');
const [code, config] = git('show', '-s', '--format=%P', merge).split(' ');
const fork = git('merge-base', code, config);
const groups = ['command-stats', 'command-dir', 'shape-box', 'tree-star', 'tree-box'];
const protectedPaths = ['src/api', 'src/core', 'src/cli', 'src/domain', 'src/application',
  'src/infrastructure', 'src/builtins', 'src/bootstrap', 'src/host/loader'];
const checked = new Map();
for (const [side, end, allowed] of [['A', code, 'src/host/compose.ts'], ['B', config, 'plugins.config.json']]) {
  const commits = git('rev-list', '--reverse', '--first-parent', fork + '..' + end).split('\n');
  assert.equal(commits.length, groups.length);
  for (const [i, commit] of commits.entries()) {
    const parent = commit + '^';
    const dir = 'plugins/' + groups[i];
    const previous = groups.slice(0,i).map(g => 'plugins/' + g);
    for (const path of [...protectedPaths, ...previous, allowed]) {
      assert.ok(git('ls-tree', parent, '--', path), 'Missing parent path ' + path);
    }
    assert.equal(git('ls-tree', parent, '--', dir), '');
    const tree = git('rev-parse', commit + ':' + dir);
    if (side === 'A') checked.set(dir, tree);
    else assert.equal(tree, checked.get(dir), 'different plugin sources: ' + dir);
    const paths = git('diff', '--no-renames', '--name-only', parent, commit).split('\n');
    assert.ok(paths.includes(allowed));
    for (const path of paths) {
      assert.ok(path === allowed || path.startsWith(dir + '/') || path.startsWith('tests/'), path);
    }
    assert.equal(git('diff', '--name-status', parent, commit, '--', ...protectedPaths,
      'plugins', ':(exclude)' + dir + '/**'), '');
    console.log(side, commit.slice(0,12), dir, 'OK', paths.length, 'files');
  }
}
assert.equal(git('diff', '--name-only', code, merge), 'plugins.config.json');
assert.equal(git('diff', '--name-only', config, merge), 'src/host/compose.ts');
assert.equal(git('diff', '--name-only', merge, tip, '--','src','plugins','plugins.config.json'), '');
console.log('Both histories verified. No later runtime changes.');
