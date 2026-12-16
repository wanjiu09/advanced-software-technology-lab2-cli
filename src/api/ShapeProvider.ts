import type { Shape } from '../domain/Shape.js';

export type ShapeAttributes = Readonly<Record<string, string>>;

/** Narrow construction port for composite providers. No registry or document access. */
export interface ShapeBuilder {
  create(type: string, id: string, attributes: ShapeAttributes): Shape;
}

export interface ShapeProvider {
  readonly name: string;
  readonly syntax?: string;
  parameters(values: readonly string[]): ShapeAttributes;
  /** Build a complete, detached tree. Only the editor can attach it to a document. */
  create(id: string, attributes: ShapeAttributes, builder: ShapeBuilder): Shape;
  /** Return an empty shell. The codec imports the saved attributes and children once. */
  read(id: string): Shape;
  created?(shape: Shape): string;
}
