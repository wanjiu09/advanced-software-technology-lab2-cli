import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AttributeHandler } from '../src/api/AttributeHandler.js';
import type { ShapeAttributes, ShapeProvider } from '../src/api/ShapeProvider.js';
import BoxPlugin from '../plugins/shape-box/index.js';
import { PartStub } from './support/PartStub.js';

test('isolated activation creates a complete template through the construction port', () => {
  const providers: ShapeProvider[] = [];
  const handlers: AttributeHandler[] = [];
  const unused = (): never => assert.fail('unexpected dependency on another extension point');
  new BoxPlugin().activate({
    registerShape: provider => providers.push(provider), registerAttribute: handler => handlers.push(handler),
    tree: unused, registerCommand: unused, registerDecorator: unused,
  });
  assert.deepEqual(providers.map(p => p.name), ['box']);
  assert.deepEqual(handlers.map(h => h.name), ['box-attributes']);
  const provider = providers[0]!;
  assert.throws(() => provider.parameters(['1', '2']), /expected 5/);
  const requests: [string, string, ShapeAttributes][] = [];
  const box = provider.create('n1', provider.parameters(['120', '100', '160', '60', '开始']), {
    create(type, id, attributes) {
      requests.push([type, id, attributes]);
      return new PartStub(type, id, attributes);
    },
  });
  assert.deepEqual(requests, [
    ['rect', 'n1-rect', { x: '120', y: '100', width: '160', height: '60', fill: '#4a90d9' }],
    ['text', 'n1-label', { x: '140', y: '135', text: '开始' }],
  ]);
  assert.equal(box.kind, 'box');
  assert.equal(box.tagName, 'g');
  box.validateStructure();
  const handler = handlers[0]!;
  assert.equal(handler.handles(box, 'fill'), true);
  assert.equal(handler.handles(box, 'label'), true);
  assert.equal(handler.handles(box, 'stroke'), false);
  assert.equal(handler.handles(box.children[0]!, 'label'), false);
  handler.apply(box, 'fill', '#f5a623');
  handler.apply(box, 'label', '处理数据 v2');
  assert.equal(box.children[0]!.attributes.fill, '#f5a623');
  assert.equal(box.children[1]!.text, '处理数据 v2');
  assert.equal(box.attributes.fill, undefined);
  assert.throws(() => box.removeChild(box.children[0]!), /protected component/);
  assert.throws(() => provider.read('missing').validateStructure(), /invalid box/);
});
