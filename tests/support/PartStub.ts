import { Group } from '../../src/domain/Group.js';
import type { ShapeAttributes } from '../../src/api/ShapeProvider.js';

/** A minimal leaf substitute for testing the composite without loading built-in providers. */
export class PartStub extends Group {
  private content: string | undefined;

  public constructor(private readonly tag: string, id: string, attributes: ShapeAttributes) {
    super(id);
    this.content = attributes.text;
    if (attributes.fill !== undefined) this.set('fill', attributes.fill);
  }

  public override get tagName(): string { return this.tag; }
  public override get text(): string | undefined { return this.content; }
  public override get isContainer(): boolean { return false; }
  public override set(attr: string, value: string): void {
    if (attr === 'text') this.content = value;
    else super.set(attr, value);
  }
}
