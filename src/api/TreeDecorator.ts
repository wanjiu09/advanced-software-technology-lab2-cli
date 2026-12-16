import type { ShapeView } from '../application/ShapeView.js';

/** One non-empty, single-line suffix, or undefined to leave this line unchanged. */
export type TreeLabel = (node: ShapeView) => string | undefined;

export interface TreeDecorator {
  readonly name: string;
  /** Ascending, then by registration order. Defaults to zero. */
  readonly order?: number;
  /** The complete document after successful init, read or save. */
  checkpoint?(root: ShapeView): void;
  /** Called once per tree query. The visible root can itself be a subtree. */
  labels(root: ShapeView): TreeLabel;
}
