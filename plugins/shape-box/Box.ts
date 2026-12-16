import { Group } from '../../src/domain/Group.js';
import type { Shape } from '../../src/domain/Shape.js';

/** A group with two reserved direct children. Other children remain freely editable. */
export class Box extends Group {
  public override get kind(): string { return 'box'; }
  public get frameId(): string { return `${this.id}-rect`; }
  public get labelId(): string { return `${this.id}-label`; }

  public get frame(): Shape { return this.part(this.frameId, 'rect'); }
  public get label(): Shape { return this.part(this.labelId, 'text'); }

  public override validateStructure(): void {
    this.part(this.frameId, 'rect');
    this.part(this.labelId, 'text');
  }

  public override assertIndependentChild(child: Shape): void {
    if (child.id === this.frameId || child.id === this.labelId) {
      throw new Error(`protected component: ${child.id}`);
    }
  }

  public override assertUngroupable(): void {
    throw new Error(`cannot ungroup composite shape: ${this.id}`);
  }

  protected override emptyCopy(): Box { return new Box(this.id); }

  private part(id: string, kind: string): Shape {
    const child = this.children.find(candidate => candidate.id === id);
    if (child?.kind !== kind || child.tagName !== kind) {
      throw new Error(`invalid box ${this.id}: expected ${kind}#${id} as a direct child`);
    }
    return child;
  }
}
