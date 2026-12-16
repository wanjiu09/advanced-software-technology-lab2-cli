import assert from 'node:assert/strict';
import { test } from 'node:test';
import StatsPlugin from '../plugins/command-stats/index.js';
import { StatsCommand } from '../plugins/command-stats/StatsCommand.js';
import type { Command } from '../src/api/Command.js';
import type { ShapeView } from '../src/application/ShapeView.js';

const root: ShapeView = {
  id: undefined, kind: 'svg', tagName: 'svg', isContainer: true, children: [], parent: undefined,
  attributes: {}, text: undefined, points: [], geometryNames: [],
};
const rect: ShapeView = { ...root, id: 'r', kind: 'rect', tagName: 'rect', isContainer: false };
const circle: ShapeView = { ...rect, id: 'c', kind: 'circle', tagName: 'circle' };
const text: ShapeView = { ...rect, id: 't', kind: 'text', tagName: 'text', text: '开始' };
const group: ShapeView = { ...root, id: 'g1', kind: 'g', tagName: 'g' };

test('stats registers its help and reads only the current document at execution', async () => {
  const commands: Command[] = [];
  let current = root;
  let queries = 0;
  new StatsPlugin().activate({
    registerCommand(command) { commands.push(command); },
    tree() { queries++; return current; },
  });
  assert.deepEqual(commands.map(item => item.name), ['stats']);
  const stats = commands[0]!;
  assert.equal(stats.helpLines()[0], '  stats');
  assert.equal(queries, 0);
  assert.deepEqual(await stats.execute([]), ['(total 0, containers 0)']);
  current = { ...root, children: [group] };
  assert.deepEqual(await stats.execute([]), ['(total 0, containers 1)']);
  current = { ...root, children: [circle, rect] };
  assert.deepEqual(await stats.execute([]), ['circle: 1  rect: 1  (total 2, containers 0)']);
  assert.equal(queries, 3);
});

test('stats includes nested composite leaves in first-seen depth-first order and omits the canvas', () => {
  const box: ShapeView = {
    ...group, kind: 'box', id: 'n', children: [{ ...rect, id: 'n-rect' }, { ...text, id: 'n-label' }],
  };
  const scene: ShapeView = {
    ...root, children: [{ ...group, children: [rect, circle, box] }, text, { ...rect, id: 'r2' }],
  };
  const before = structuredClone(scene);
  const stats = new StatsCommand(() => scene);
  assert.deepEqual(stats.execute([]), ['rect: 3  circle: 1  text: 2  (total 6, containers 2)']);
  assert.deepEqual(stats.execute([]), ['rect: 3  circle: 1  text: 2  (total 6, containers 2)']);
  assert.deepEqual(scene, before);
});

test('stats counts open-ended logical kinds, including leaves with shared SVG tag names', () => {
  const diamond = { ...rect, kind: 'diamond', tagName: 'path' };
  const star = { ...rect, kind: 'star', tagName: 'path' };
  const custom = { ...group, kind: 'layer', children: [star, diamond] };
  const stats = new StatsCommand(() => ({ ...root, children: [custom, circle] }));
  assert.deepEqual(stats.execute([]), ['star: 1  diamond: 1  circle: 1  (total 3, containers 1)']);
});

test('stats validates arguments before querying the document and propagates missing-document errors', () => {
  const stats = new StatsCommand(() => { throw new Error('no document'); });
  assert.throws(() => stats.execute(['unexpected']), { message: 'usage: stats' });
  assert.throws(() => stats.execute([]), { message: 'no document' });
});
