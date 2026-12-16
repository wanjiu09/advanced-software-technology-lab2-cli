import type { TreeDecorator, TreeLabel } from '../../src/api/TreeDecorator.js';

export class BoxTypeLabel implements TreeDecorator {
  public readonly name = 'box-type-label';

  public labels(): TreeLabel {
    return (node) => node.isContainer && node.kind === 'box' ? '(box)' : undefined;
  }
}
