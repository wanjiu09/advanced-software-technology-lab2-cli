import assert from 'node:assert/strict';
import { test } from 'node:test';
import TreeStarPlugin from '../plugins/tree-star/index.js';
import type { TreeDecorator } from '../src/api/TreeDecorator.js';
import type { ShapeView } from '../src/application/ShapeView.js';

function activate(plugin = new TreeStarPlugin()): TreeDecorator {
  const registered: TreeDecorator[] = [];
  plugin.activate({ registerDecorator(value) { registered.push(value); } });
  assert.deepEqual(registered.map((entry) => entry.name), ['modified-star']);
  return registered[0]!;
}

function node(id: string | undefined, children: ShapeView[], extra: Partial<ShapeView> = {}): ShapeView {
  const tagName = id === undefined ? 'svg' : 'g';
  return {
    id, kind: tagName, tagName, isContainer: true, children, parent: id ? 'svg' : undefined,
    attributes: {}, text: undefined, points: [], geometryNames: [], ...extra,
  };
}

function label(text: string, parent = 'flow'): ShapeView {
  return node('title', [], { text, tagName: 'text', kind: 'text', parent: `g#${parent}`, isContainer: false });
}

function scene(text: string): ShapeView {
  return node(undefined, [node('flow', [label(text)]), node('unused', [])]);
}

function marked(star: TreeDecorator, root: ShapeView): (string | undefined)[] {
  const render = star.labels(root);
  const result: (string | undefined)[] = [];
  const collect = (view: ShapeView): void => {
    const value = render(view);
    if (value !== undefined) {
      assert.equal(value, '*');
      result.push(view.id);
    }
    view.children.forEach(collect);
  };
  collect(root);
  return result;
}

test('modified-star follows a save point through creation, edit, undo, redo and a new save', () => {
  const star = activate();
  const empty = node(undefined, []);
  star.checkpoint!(empty);
  assert.deepEqual(marked(star, empty), []);
  assert.deepEqual(marked(star, scene('开始')), [undefined, 'flow', 'title', 'unused']);
  star.checkpoint!(scene('开始'));
  assert.deepEqual(marked(star, scene('开始')), []);
  const changed = scene('处理中');
  assert.deepEqual(marked(star, changed), [undefined, 'flow', 'title']);
  assert.deepEqual(marked(star, changed.children[0]!), ['flow', 'title']);
  assert.deepEqual(marked(star, scene('开始')), []); // undo to a freshly restored snapshot
  assert.deepEqual(marked(star, scene('处理中')), [undefined, 'flow', 'title']); // redo
  star.checkpoint!(changed);
  assert.deepEqual(marked(star, scene('处理中')), []);
});

test('reordering and deletion mark the affected container, reparenting marks both branches', () => {
  const star = activate();
  const saved = scene('开始');
  star.checkpoint!(saved);
  assert.deepEqual(marked(star, node(undefined, [...saved.children].reverse())), [undefined]);
  assert.deepEqual(marked(star, node(undefined, [node('flow', []), node('unused', [])])), [undefined, 'flow']);
  const moved = node(undefined, [node('flow', []), node('unused', [label('开始', 'unused')])]);
  assert.deepEqual(marked(star, moved), [undefined, 'flow', 'unused', 'title']);
  assert.deepEqual(marked(star, scene('开始')), []);
});

test('canvas dimensions and actual attribute values matter, attribute insertion order does not', () => {
  const star = activate();
  const saved = node(undefined, [], { attributes: { width: '800', height: '600' } });
  star.checkpoint!(saved);
  assert.deepEqual(marked(star, { ...saved, attributes: { height: '600', width: '800' } }), []);
  assert.deepEqual(marked(star, { ...saved, attributes: { width: '900', height: '600' } }), [undefined]);
});

test('independent activations and replacement checkpoints isolate documents that share IDs', () => {
  const plugin = new TreeStarPlugin();
  const left = activate(plugin);
  const right = activate(plugin);
  left.checkpoint!(scene('one'));
  right.checkpoint!(scene('two'));
  assert.deepEqual(marked(left, scene('one')), []);
  assert.deepEqual(marked(right, scene('one')), [undefined, 'flow', 'title']);
  left.checkpoint!(node(undefined, []));
  assert.deepEqual(marked(left, scene('one')), [undefined, 'flow', 'title', 'unused']);
  assert.deepEqual(marked(right, scene('two')), []);
});
