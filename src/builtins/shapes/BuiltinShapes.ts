import type { ShapeProvider } from '../../api/ShapeProvider.js';
import { Group } from '../../domain/Group.js';
import { ShapeDefinition } from './ShapeDefinition.js';
import { Circle } from './Circle.js';
import { Ellipse } from './Ellipse.js';
import { Line } from './Line.js';
import { Rect } from './Rect.js';
import { Text } from './Text.js';

export class BuiltinShapes {
  public providers(): readonly ShapeProvider[] {
    return [
      new ShapeDefinition('rect', id => new Rect(id), ['x', 'y', 'width', 'height'], 'fill'),
      new ShapeDefinition('circle', id => new Circle(id), ['cx', 'cy', 'r'], 'fill'),
      new ShapeDefinition('ellipse', id => new Ellipse(id), ['cx', 'cy', 'rx', 'ry'], 'fill'),
      new ShapeDefinition('line', id => new Line(id), ['x1', 'y1', 'x2', 'y2'], 'stroke'),
      new ShapeDefinition('text', id => new Text(id), ['x', 'y', 'text']),
      new ShapeDefinition('g', id => new Group(id), []),
    ];
  }
}
