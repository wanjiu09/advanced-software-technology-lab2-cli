import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AttributeHandler } from '../src/api/AttributeHandler.js';
import type { ShapeProvider } from '../src/api/ShapeProvider.js';
import { EditorSession } from '../src/application/EditorSession.js';
import { BuiltinShapes } from '../src/builtins/shapes/BuiltinShapes.js';
import { Group } from '../src/domain/Group.js';
import { ShapeFactory } from '../src/domain/ShapeFactory.js';

function scene(...handlers: AttributeHandler[]): EditorSession {
  const editor = new EditorSession(new ShapeFactory(new BuiltinShapes().providers(), handlers));
  editor.initialize();
  editor.create('g', 'pair', []);
  editor.create('rect', 'frame', ['1', '2', '3', '4', 'red'], 'pair');
  editor.create('text', 'title', ['1', '2', 'first'], 'pair');
  return editor;
}

test('shape registration determines both CLI construction and SVG restoration', () => {
  const providers = new BuiltinShapes().providers();
  assert.deepEqual(providers.map(p => p.name), ['rect', 'circle', 'ellipse', 'line', 'text', 'g']);
  const disabled = new ShapeFactory(providers.filter(p => p.name !== 'circle'));
  assert.equal(disabled.create('rect', 'r').kind, 'rect');
  assert.throws(() => disabled.create('circle', 'c'), /unknown shape type: circle/);
  assert.throws(() => disabled.createSvg('circle', 'c', {}), /unknown shape type: circle/);
  assert.throws(() => new ShapeFactory([...providers, providers[0]!]), /duplicate registration: shapes\/rect/);
  assert.throws(() => new ShapeFactory([]).create('g', 'missing'), /unknown shape type: g/);
});

test('invalid provider identity or a mismatched SVG representation is rejected', () => {
  const broken: ShapeProvider = {
    name: 'g', parameters: () => ({}),
    create: () => new Group('wrong-id'), read: id => new Group(id),
  };
  const factory = new ShapeFactory([broken]);
  assert.throws(() => factory.create('g', 'expected'), /invalid shape provider result/);
  assert.throws(() => factory.createSvg('rect', 'r', { 'data-kind': 'g' }), /invalid SVG representation/);
});

test('handlers see a frozen identity during matching, unmatched attributes use the original whitelist', () => {
  const editor = scene({
    name: 'observer',
    handles(target) {
      assert.deepEqual(target, { id: 'frame', kind: 'rect', tagName: 'rect' });
      assert.ok(Object.isFrozen(target));
      return false;
    },
    apply() { assert.fail('unmatched handler ran'); },
  });
  editor.set('frame', 'fill', 'blue');
  assert.equal(editor.show('frame').attributes.fill, 'blue');
  assert.throws(() => editor.set('frame', 'label', 'invalid'), { message: 'unknown attribute: label' });
  editor.undo();
  assert.equal(editor.show('frame').attributes.fill, 'red');

  const malformed = scene({ name: 'bad', handles: () => 'false' as never, apply() { assert.fail(); } });
  assert.throws(() => malformed.set('frame', 'fill', 'green'), /invalid attribute match: bad/);
  assert.equal(malformed.show('frame').attributes.fill, 'red');
});

test('multiple child changes form one undo unit, redo replays the memento without invoking handlers', () => {
  let calls = 0;
  const editor = scene({
    name: 'pair',
    handles: (target, attr) => target.kind === 'g' && attr === 'pair',
    apply(target, _attribute, value) {
      calls++;
      target.children[0]!.set('fill', value);
      target.children[1]!.set('text', value);
    },
  });
  const before = editor.tree();
  editor.set('pair', 'pair', 'blue');
  const after = editor.tree();
  assert.equal(editor.show('frame').attributes.fill, 'blue');
  assert.equal(editor.show('title').text, 'blue');
  editor.undo();
  assert.deepEqual(editor.tree(), before);
  editor.redo();
  assert.deepEqual(editor.tree(), after);
  assert.equal(calls, 1);
});

test('two matches fail before applying either handler, with both history stacks intact', () => {
  let applications = 0;
  const handler = (name: string): AttributeHandler => ({
    name, handles: () => true, apply() { applications++; },
  });
  const editor = scene(handler('a'), handler('b'));
  editor.undo();
  const before = editor.tree();
  assert.throws(() => editor.set('frame', 'fill', 'green'), { message: 'attribute handler conflict: rect/fill (a, b)' });
  assert.deepEqual(editor.tree(), before);
  assert.equal(applications, 0);
  editor.redo();
  assert.equal(editor.show('title').text, 'first');
  editor.undo();
  editor.undo();
  assert.equal(editor.show('pair').children.length, 0);
});

test('partial failure rolls back the child change, skips fallback and preserves pre-existing redo', () => {
  const editor = scene({
    name: 'failing-fill',
    handles: (target, attr) => target.kind === 'g' && attr === 'fill',
    apply(target, attr, value) {
      target.children[0]!.set(attr, value);
      throw new Error('failed after first write');
    },
  });
  editor.move('pair', '10', '0');
  const moved = editor.tree();
  editor.undo();
  const before = editor.tree();
  assert.throws(() => editor.set('pair', 'fill', 'green'), /failed after first write/);
  assert.deepEqual(editor.tree(), before);
  assert.equal(editor.show('pair').attributes.fill, undefined);
  editor.redo();
  assert.deepEqual(editor.tree(), moved);
  editor.undo();
  editor.undo();
  assert.deepEqual(editor.show('pair').children.map(c => c.id), ['frame']);
});
