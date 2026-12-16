import type { ShapeAttributes, ShapeBuilder, ShapeProvider } from '../../src/api/ShapeProvider.js';
import { Geometry } from '../../src/domain/Geometry.js';
import type { Shape } from '../../src/domain/Shape.js';
import { Box } from './Box.js';

export class BoxProvider implements ShapeProvider {
  public readonly name = 'box';
  public readonly syntax = 'create box <id> <x> <y> <w> <h> "<label>" [in <containerId>]';

  public parameters(values: readonly string[]): ShapeAttributes {
    if (values.length !== 5) throw new Error('expected 5 shape parameters');
    return Object.freeze({ x: values[0]!, y: values[1]!, width: values[2]!, height: values[3]!, label: values[4]! });
  }

  public create(id: string, attributes: ShapeAttributes, builder: ShapeBuilder): Box {
    const { x, y, width, height, label } = attributes;
    if (x === undefined || y === undefined || width === undefined || height === undefined || label === undefined) {
      throw new Error('expected 5 shape parameters');
    }
    const box = new Box(id);
    box.appendChild(builder.create('rect', box.frameId, { x, y, width, height, fill: '#4a90d9' }));
    // At the reference height 60, the text baseline lies 35 units below the top.
    box.appendChild(builder.create('text', box.labelId, {
      x: String(Geometry.parseNumber(x, 'x') + 20),
      y: String(Geometry.parseNumber(y, 'y') + Geometry.parseNumber(height, 'height') / 2 + 5),
      text: label,
    }));
    return box;
  }

  public read(id: string): Box { return new Box(id); }

  public created(shape: Shape): string {
    const parts = [shape, ...shape.children].map(item => `${item.tagName}#${item.id}`);
    return `box#${shape.id} created (${parts.join(' + ')})`;
  }
}
