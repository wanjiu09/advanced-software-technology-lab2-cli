import type { ShapeProvider } from '../../api/ShapeProvider.js';
import type { Shape } from '../../domain/Shape.js';

/** Default provider for shapes created by assigning their positional attributes. */
export class ShapeDefinition implements ShapeProvider {
  public constructor(
    public readonly name: string,
    private readonly creator: (id: string) => Shape,
    private readonly required: readonly string[],
    private readonly optional?: string,
  ) {}

  public read(id: string): Shape { return this.creator(id); }

  public create(id: string, attributes: Readonly<Record<string, string>>): Shape {
    const shape = this.creator(id);
    for (const [name, value] of Object.entries(attributes)) {
      shape.set(name, value);
    }
    return shape;
  }

  public parameters(values: readonly string[]): Readonly<Record<string, string>> {
    const maximum = this.required.length + (this.optional === undefined ? 0 : 1);
    if (values.length < this.required.length || values.length > maximum) {
      throw new Error(`expected ${this.required.length}${maximum === this.required.length ? '' : ` to ${maximum}`} shape parameters`);
    }
    const names = this.optional === undefined ? this.required : [...this.required, this.optional];
    return Object.freeze(Object.fromEntries(values.map((value, index) => [names[index]!, value])));
  }
}
