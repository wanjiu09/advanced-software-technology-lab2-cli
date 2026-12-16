/** Immutable query projection; no mutable domain objects cross into CLI. */
export interface ShapeView {
  readonly id: string | undefined;
  /** Logical shape type, which can differ from the serialized SVG tag. */
  readonly kind: string;
  readonly tagName: string;
  readonly isContainer: boolean;
  readonly parent: string | undefined;
  readonly attributes: Readonly<Record<string, string>>;
  readonly text: string | undefined;
  readonly points: readonly (readonly [number, number])[];
  readonly geometryNames: readonly string[];
  readonly children: readonly ShapeView[];
}
