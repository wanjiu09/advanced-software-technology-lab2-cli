import type { ShapeView } from '../application/ShapeView.js';
import type { TreeDecorator } from './TreeDecorator.js';

/** Capability for trusted editing commands. Optional commands only receive PluginContext. */
export interface Editor {
  extraSyntax(): readonly string[];
  readonly decorators: readonly TreeDecorator[];
  initialize(width?: string, height?: string): void;
  canvas(width?: string, height?: string): Readonly<{ width: number; height: number }>;
  create(type: string, id: string, values: readonly string[], containerId?: string): string;
  move(id: string, dx: string, dy: string): string;
  scale(id: string, factor: string): string;
  set(id: string, attribute: string, value: string): string;
  delete(id: string): string;
  group(id: string, ids: readonly string[]): string;
  ungroup(id: string): string;
  addto(containerId: string, id: string): string;
  front(id: string): string;
  back(id: string): string;
  undo(): string;
  redo(): string;
  tree(id?: string): ShapeView;
  show(id: string): ShapeView;
  read(path: string): Promise<readonly string[]>;
  save(path?: string): Promise<readonly string[]>;
}

export interface Presentation {
  tree(view: ShapeView, decorators?: readonly TreeDecorator[]): readonly string[];
  show(view: ShapeView): readonly string[];
}
