import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TreeDecorator } from '../src/api/TreeDecorator.js';
import type { ShapeView } from '../src/application/ShapeView.js';
import { EditorSession } from '../src/application/EditorSession.js';
import { ShapeFactory } from '../src/domain/ShapeFactory.js';
import { BuiltinShapes } from '../src/builtins/shapes/BuiltinShapes.js';
import { MemorySvgStorage } from './support/MemorySvgStorage.js';
import { ShapePresenter } from '../src/cli/ShapePresenter.js';

const leaf: ShapeView = {
  id: 'item', kind: 'rect', tagName: 'rect', isContainer: false, children: [], parent: 'g#layer',
  attributes: { x: '4', fill: 'red' }, text: undefined, points: [], geometryNames: ['x'],
};
const group: ShapeView = {
  ...leaf, id: 'layer', kind: 'g', tagName: 'g', isContainer: true, children: [leaf], parent: 'svg',
  attributes: {}, geometryNames: [],
};
const root: ShapeView = {
  ...group, id: undefined, kind: 'svg', tagName: 'svg', children: [group], parent: undefined,
  attributes: { width: '800', height: '600' },
};

test('without decorators, tree preserves the original line bytes and subtree heading', () => {
  const presenter = new ShapePresenter();
  assert.deepEqual(presenter.tree(root), ['svg (800x600)', '└── g#layer', '    └── rect#item x=4 fill=red']);
  assert.deepEqual(presenter.tree(group, []), ['g#layer', '└── rect#item x=4 fill=red']);
  const logical = { ...group, kind: 'component' };
  assert.equal(presenter.show(logical)[0], 'component#layer  parent=svg');
  assert.equal(presenter.tree(logical)[0], 'g#layer');
});

test('decorators prepare once per visible tree and append in stable order on all lines', () => {
  const requests: ShapeView[] = [];
  const trailing: TreeDecorator = {
    name: 'trailing', order: 5,
    labels(view) {
      requests.push(view);
      return (node) => node.isContainer ? 'tail' : undefined;
    },
  };
  const decorators: readonly TreeDecorator[] = Object.freeze([
    trailing,
    { name: 'position', labels: () => (node) => node.id ?? 'root' },
    { name: 'visible', labels: (view) => (node) => view === node ? 'here' : undefined },
  ]);
  const presenter = new ShapePresenter();
  assert.deepEqual(presenter.tree(root, decorators), [
    'svg (800x600) root here tail', '└── g#layer layer tail', '    └── rect#item x=4 fill=red item',
  ]);
  assert.deepEqual(presenter.tree(group, decorators), ['g#layer layer here tail', '└── rect#item x=4 fill=red item']);
  assert.deepEqual(requests, [root, group]);
});

test('a decorator cannot insert blank suffixes, extra lines or non-text values', () => {
  const presenter = new ShapePresenter();
  for (const value of ['', '  ', ' end', 'end ', 'a\nb', 'a\rb', 'a\u2028b', 4]) {
    const invalid: TreeDecorator = { name: 'bad', labels: () => () => value as string };
    assert.throws(() => presenter.tree(root, [invalid]), { message: 'invalid tree decorator: bad' });
  }
  assert.equal(presenter.tree(root)[0], 'svg (800x600)');
});

test('checkpoint receives only successful init, save and read, and failed observers are isolated', async () => {
  const checkpoints: ShapeView[] = [];
  const warnings: string[] = [];
  const storage = new MemorySvgStorage();
  const observer: TreeDecorator = {
    name: 'observer', labels: () => () => undefined,
    checkpoint(view) { checkpoints.push(view); },
  };
  const failing: TreeDecorator = {
    name: 'broken', labels: () => () => undefined,
    checkpoint(view) { if (view.children.length > 0) throw new Error('unavailable'); },
  };
  const session = new EditorSession(new ShapeFactory(new BuiltinShapes().providers()), storage,
    [failing, observer], (message) => warnings.push(message));
  session.initialize();
  const empty = session.tree();
  session.create('rect', 'r', ['1', '2', '3', '4']);
  session.undo();
  session.redo();
  session.canvas('300', '250');
  const ready = session.tree();
  storage.failNextWrite();
  await assert.rejects(session.save('example.svg'));
  await assert.rejects(session.read('missing.svg'));
  assert.throws(() => session.initialize('-1'));
  assert.deepEqual(checkpoints, [empty]);
  assert.deepEqual(warnings, []);

  assert.deepEqual(await session.save('example.svg'), ['saved to example.svg (1 elements)']);
  assert.deepEqual(warnings, ['warning: disabled tree decorator: broken']);
  assert.deepEqual(session.decorators, [observer]);
  session.delete('r');
  await session.read('example.svg');
  assert.deepEqual(checkpoints, [empty, ready, ready]);
  assert.equal(warnings.length, 1);
  assert.ok(Object.isFrozen(checkpoints[1]!.children[0]!.attributes));
});
