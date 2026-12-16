import assert from 'node:assert/strict';
import { test } from 'node:test';
import TreeBoxPlugin from '../plugins/tree-box/index.js';
import type { TreeDecorator } from '../src/api/TreeDecorator.js';
import type { ShapeView } from '../src/application/ShapeView.js';

test('box-type-label uses the logical container kind, never its name, SVG tag or child IDs', () => {
  const registered: TreeDecorator[] = [];
  new TreeBoxPlugin().activate({ registerDecorator(value) { registered.push(value); } });
  assert.deepEqual(registered.map((entry) => entry.name), ['box-type-label']);
  const group: ShapeView = {
    id: 'box', kind: 'g', tagName: 'g', isContainer: true, children: [], parent: 'svg',
    attributes: {}, text: undefined, points: [], geometryNames: [],
  };
  const box = { ...group, id: 'n1', kind: 'box' };
  const child = { ...group, id: 'n1-rect', kind: 'rect', tagName: 'rect', isContainer: false };
  const root = { ...group, id: undefined, kind: 'svg', tagName: 'svg', children: [box, group] };
  const label = registered[0]!.labels(root);
  assert.equal(label(root), undefined);
  assert.equal(label(group), undefined);
  assert.equal(label(child), undefined);
  assert.equal(label(box), '(box)');
  assert.equal(label({ ...box, isContainer: false }), undefined);
  assert.equal(label({ ...box, kind: 'g', children: [child] }), undefined);
});
