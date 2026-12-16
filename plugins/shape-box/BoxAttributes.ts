import type { AttributeChange, AttributeHandler, ShapeIdentity } from '../../src/api/AttributeHandler.js';
import type { Shape } from '../../src/domain/Shape.js';
import { Box } from './Box.js';

export class BoxAttributes implements AttributeHandler {
  public readonly name = 'box-attributes';

  public handles(target: ShapeIdentity, attribute: string): boolean {
    return target.kind === 'box' && (attribute === 'fill' || attribute === 'label');
  }

  public apply(target: Shape, attribute: string, value: string): AttributeChange {
    if (!(target instanceof Box) || !this.handles(target, attribute)) {
      throw new Error(`unsupported box attribute: ${attribute}`);
    }
    const name = `box#${target.id}`;
    if (attribute === 'fill') {
      const frame = target.frame;
      const previous = frame.attributes.fill;
      frame.set('fill', value);
      return {
        summary: `${name} fill propagated to ${frame.id}`,
        undoSummary: `${name} fill restored: ${JSON.stringify(previous) ?? '(default)'}`,
      };
    }
    const label = target.label;
    const previous = label.text;
    label.set('text', value);
    return {
      summary: `${name} label updated: ${JSON.stringify(value)}`,
      undoSummary: `${name} label restored: ${JSON.stringify(previous)}`,
    };
  }
}
