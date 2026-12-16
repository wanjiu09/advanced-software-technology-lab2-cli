import type { ShapeView } from '../../src/application/ShapeView.js';

/** One depth-first traversal per invocation. Map preserves the first visit of each leaf kind. */
export class ShapeStatistics {
  private readonly counts = new Map<string, number>();
  private total = 0;
  private containers = 0;

  public include(node: ShapeView): void {
    if (node.isContainer) {
      this.containers++;
      for (const child of node.children) this.include(child);
    } else {
      this.total++;
      this.counts.set(node.kind, (this.counts.get(node.kind) ?? 0) + 1);
    }
  }

  public summary(): string {
    const counts = Array.from(this.counts, ([kind, count]) => `${kind}: ${count}`);
    return [...counts, `(total ${this.total}, containers ${this.containers})`].join('  ');
  }
}
