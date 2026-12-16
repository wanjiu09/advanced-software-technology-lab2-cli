import type { TreeDecorator, TreeLabel } from '../../src/api/TreeDecorator.js';
import type { ShapeView } from '../../src/application/ShapeView.js';

/** Document IDs are unique. The undefined key belongs only to the canvas. */
export class ModifiedStar implements TreeDecorator {
  public readonly name = 'modified-star';
  public readonly order = 100;
  private saved = new Map<ShapeView['id'], string>();

  public checkpoint(root: ShapeView): void {
    const snapshot = new Map<ShapeView['id'], string>();
    const collect = (node: ShapeView): void => {
      snapshot.set(node.id, this.content(node));
      node.children.forEach(collect);
    };
    collect(root);
    this.saved = snapshot;
  }

  public labels(root: ShapeView): TreeLabel {
    const changed = new Set<ShapeView['id']>();
    const compare = (node: ShapeView): void => {
      // Visit every branch before propagating changes, even if this node has changed.
      node.children.forEach(compare);
      if (this.saved.get(node.id) !== this.content(node) ||
          node.children.some((child) => changed.has(child.id))) {
        changed.add(node.id);
      }
    };
    compare(root);
    return (node) => changed.has(node.id) ? '*' : undefined;
  }

  private content(node: ShapeView): string {
    // Attribute order has no meaning. Child order does affect SVG drawing order.
    const attributes = Object.keys(node.attributes).sort().map((key) => [key, node.attributes[key]]);
    return JSON.stringify([
      node.kind, node.tagName, node.parent, attributes, node.text, node.children.map((child) => child.id),
    ]);
  }
}
