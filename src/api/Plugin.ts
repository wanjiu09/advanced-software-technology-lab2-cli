import type { ShapeView } from '../application/ShapeView.js';
import type { AttributeHandler } from './AttributeHandler.js';
import type { Command } from './Command.js';
import type { ShapeProvider } from './ShapeProvider.js';
import type { TreeDecorator } from './TreeDecorator.js';

export interface PluginContext {
  registerShape(provider: ShapeProvider): void;
  registerCommand(command: Command): void;
  registerDecorator(decorator: TreeDecorator): void;
  registerAttribute(handler: AttributeHandler): void;
  tree(id?: string): ShapeView;
}

export type Options = Readonly<Record<string, unknown>>;
export interface Plugin {
  activate(context: PluginContext, options: Options): void | Promise<void>;
}

export interface Contributions {
  readonly shapes?: readonly string[];
  readonly commands?: readonly string[];
  readonly decorators?: readonly string[];
  readonly attributes?: readonly string[];
}

export interface Manifest {
  readonly name: string;
  readonly contributes: Contributions;
}
