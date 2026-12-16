import type { Shape } from '../domain/Shape.js';

export interface ShapeIdentity {
  readonly id: string;
  readonly kind: string;
  readonly tagName: string;
}

export interface AttributeChange {
  readonly summary: string;
  readonly undoSummary: string;
}

/** Matching receives only an immutable identity. Apply runs inside one synchronous edit. */
export interface AttributeHandler {
  readonly name: string;
  handles(target: ShapeIdentity, attribute: string): boolean;
  apply(target: Shape, attribute: string, value: string): AttributeChange | void;
}
