import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { EditorSession } from '../src/application/EditorSession.js';
import { BuiltinShapes } from '../src/builtins/shapes/BuiltinShapes.js';
import { ShapeFactory } from '../src/domain/ShapeFactory.js';
import { SvgCodec } from '../src/infrastructure/SvgCodec.js';
import { SvgFileStorage } from '../src/infrastructure/SvgFileStorage.js';
import { BoxAttributes } from '../plugins/shape-box/BoxAttributes.js';
import { BoxProvider } from '../plugins/shape-box/BoxProvider.js';

const template = ['120', '100', '160', '60', '开始'];

function factory(withAttributes = true): ShapeFactory {
  return new ShapeFactory([...new BuiltinShapes().providers(), new BoxProvider()],
    withAttributes ? [new BoxAttributes()] : []);
}

function session(): EditorSession {
  const shapes = factory();
  const editor = new EditorSession(shapes, new SvgFileStorage(new SvgCodec(shapes)));
  editor.initialize();
  return editor;
}

test('box attributes are separate undo units and survive snapshot materialization', () => {
  const editor = session();
  assert.equal(editor.create('box', 'n1', template), 'box#n1 created (g#n1 + rect#n1-rect + text#n1-label)');
  const initial = editor.tree();
  assert.equal(editor.set('n1', 'fill', '#f5a623'), 'box#n1 fill propagated to n1-rect');
  assert.equal(editor.show('n1-rect').attributes.fill, '#f5a623');
  assert.equal(editor.show('n1').attributes.fill, undefined);
  const filled = editor.tree();
  assert.equal(editor.set('n1', 'label', '处理数据 v2'), 'box#n1 label updated: "处理数据 v2"');
  assert.equal(editor.show('n1-label').text, '处理数据 v2');
  const renamed = editor.tree();
  assert.equal(editor.undo(), 'box#n1 label restored: "开始"');
  assert.deepEqual(editor.tree(), filled);
  editor.undo();
  assert.deepEqual(editor.tree(), initial);
  editor.redo();
  assert.deepEqual(editor.tree(), filled);
  editor.redo();
  assert.deepEqual(editor.tree(), renamed);
  editor.set('n1', 'label', '');
  assert.equal(editor.show('n1-label').text, '');
});

test('a shape provider can be used with its attribute handler disabled', () => {
  const editor = new EditorSession(factory(false));
  editor.initialize();
  editor.create('box', 'node', template);
  assert.throws(() => editor.set('node', 'label', 'old'), /unknown attribute: label/);
  editor.set('node', 'fill', 'red');
  assert.equal(editor.show('node').attributes.fill, 'red');
  assert.equal(editor.show('node-rect').attributes.fill, '#4a90d9');
});

test('nested composite moves, scales, groups and deletes as a whole', () => {
  const editor = session();
  editor.create('g', 'root', []);
  editor.create('box', 'a', template, 'root');
  editor.create('box', 'b', template, 'a');
  const initial = editor.tree();
  assert.equal(editor.move('a', '0', '100'), 'box#a moved by (0,100)');
  assert.equal(editor.show('b-label').attributes.y, '235');
  assert.equal(editor.show('a-rect').attributes.y, '200');
  assert.equal(editor.undo(), 'box#a moved back by (0,-100)');
  assert.deepEqual(editor.tree(), initial);
  editor.scale('a', '2');
  assert.equal(editor.show('b-rect').attributes.width, '320');
  editor.undo();
  editor.delete('a');
  assert.deepEqual(editor.tree('root').children, []);
  editor.undo();
  assert.deepEqual(editor.tree(), initial);
  editor.create('line', 'edge', ['1', '2', '3', '4'], 'root');
  editor.group('cluster', ['edge', 'a']);
  assert.deepEqual(editor.show('cluster').children.map(s => s.id), ['a', 'edge']);
  editor.ungroup('cluster');
  assert.equal(editor.show('a').kind, 'box');
  editor.addto('root', 'b');
  assert.equal(editor.show('a').children.length, 2);
});

test('parent or derived ID collisions reject the whole insertion and preserve redo', () => {
  for (const collision of ['n1', 'n1-rect', 'n1-label']) {
    const editor = session();
    editor.create('g', 'other', []);
    editor.create('circle', collision, ['1', '2', '3'], 'other');
    editor.move(collision, '10', '0');
    editor.undo();
    const before = editor.tree();
    assert.throws(() => editor.create('box', 'n1', template), { message: 'id already exists: ' + collision });
    assert.deepEqual(editor.tree(), before);
    editor.redo();
    assert.equal(editor.show(collision).attributes.cx, '11');
  }
});

test('ungroup and direct removal or relocation of reserved parts fail atomically', () => {
  const editor = session();
  editor.create('g', 'other', []);
  editor.create('box', 'node', template);
  assert.throws(() => editor.ungroup('node'), { message: 'cannot ungroup composite shape: node' });
  editor.addto('other', 'node');
  editor.create('g', 'plain', []);
  const before = editor.tree();
  assert.throws(() => editor.ungroup('node'), { message: 'cannot ungroup composite shape: node' });
  for (const id of ['node-rect', 'node-label']) {
    for (const attempt of [
      () => editor.delete(id), () => editor.addto('other', id), () => editor.group('merge', ['plain', id]),
      () => editor.front(id), () => editor.back(id), () => editor.move(id, '1', '1'), () => editor.scale(id, '2'),
    ]) {
      assert.throws(attempt, { message: 'protected component: ' + id });
      assert.deepEqual(editor.tree(), before);
    }
  }
  editor.undo();
  assert.throws(() => editor.show('plain'), /no such shape/);
});

test('nested marked groups restore their semantic type or downgrade to standard groups', () => {
  const editor = session();
  editor.create('box', 'outer', template);
  editor.create('box', 'inside', template, 'outer');
  editor.set('outer', 'label', '<A & B>');
  editor.set('inside', 'fill', 'red');
  const codec = new SvgCodec(factory());
  const xml = codec.encode(editor.requireDocument());
  assert.match(xml, /<g id="outer" data-kind="box">/);
  assert.equal(xml.match(/data-kind="box"/g)?.length, 2);
  const restored = codec.decode(xml).document;
  assert.equal(codec.encode(restored.copy()), xml);
  assert.equal(restored.find('outer-label').text, '<A & B>');
  assert.equal(restored.find('inside').kind, 'box');
  assert.equal(restored.find('inside-rect').attributes.fill, 'red');
  const plain = new SvgCodec(new ShapeFactory(new BuiltinShapes().providers()));
  const downgraded = plain.decode(xml).document;
  assert.equal(downgraded.find('outer').kind, 'g');
  assert.equal(downgraded.find('inside').kind, 'g');
  assert.equal(downgraded.size, 6);
  assert.equal(plain.encode(downgraded), xml.replaceAll(' data-kind="box"', ''));
});

test('damaged or duplicate components reject a read without losing the current document or redo', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'shape-box-'));
  try {
    const editor = session();
    editor.create('box', 'current', template);
    const path = join(folder, 'example.svg');
    await editor.save(path);
    await editor.read(path);
    editor.set('current', 'label', 'changed after import');
    editor.undo();
    const before = editor.tree();
    for (const parts of [
      '<rect id="n-rect"/>',
      '<text id="n-rect"/><text id="n-label"/>',
      '<rect id="n-rect"/><g id="sub"><text id="n-label"/></g>',
      '<rect id="n-rect"/><text id="n-label"/><text id="n-label"/>',
    ]) {
      const xml = `<svg width="1" height="1"><g id="n" data-kind="box">${parts}</g></svg>`;
      await writeFile(path, xml);
      await assert.rejects(editor.read(path), /invalid SVG: (invalid box n|id already exists)/);
      assert.deepEqual(editor.tree(), before);
      if (parts.endsWith('<text id="n-label"/><text id="n-label"/>')) {
        const plain = new SvgCodec(new ShapeFactory(new BuiltinShapes().providers()));
        assert.throws(() => plain.decode(xml), /id already exists: n-label/);
      }
    }
    editor.redo();
    assert.equal(editor.show('current-label').text, 'changed after import');
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
