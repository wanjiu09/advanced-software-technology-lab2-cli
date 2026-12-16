import type { ShapeProvider } from '../api/ShapeProvider.js';
import type { Command } from '../api/Command.js';
import type { AttributeHandler } from '../api/AttributeHandler.js';
import type { TreeDecorator } from '../api/TreeDecorator.js';
import type { Contributions, PluginContext } from '../api/Plugin.js';
import { DuplicateRegistration } from './DuplicateRegistration.js';

export interface Extensions {
  shapes: ShapeProvider[];
  commands: Command[];
  attributes: AttributeHandler[];
  decorators: TreeDecorator[];
}

/** One activation gets its own write-set. A retained context cannot add late registrations. */
export class Registration {
  private readonly pending: Extensions = { shapes: [], commands: [], attributes: [], decorators: [] };
  private closed = false;
  private failure: Error | undefined;

  public constructor(private readonly occupied: ReadonlySet<string>) {}

  public context(tree: PluginContext['tree']): PluginContext {
    const context: PluginContext = {
      tree,
      registerShape: entry => this.add('shapes', entry, ['parameters', 'create', 'read']),
      registerCommand: entry => this.add('commands', entry, ['execute', 'helpLines']),
      registerAttribute: entry => this.add('attributes', entry, ['handles', 'apply']),
      registerDecorator: entry => this.add('decorators', entry, ['labels']),
    };
    return Object.freeze(context);
  }

  private add<K extends keyof Extensions>(category: K, value: Extensions[K][number], methods: string[]): void {
    if (this.closed) throw new Error('registration closed');
    const name = value?.name;
    const values: Extensions[K][number][] = this.pending[category];
    if (typeof name !== 'string' || !name || /[\s/]/u.test(name) ||
      methods.some(method => typeof Reflect.get(value, method) !== 'function') ||
      (category === 'decorators' && (
        ('checkpoint' in value && typeof value.checkpoint !== 'function') ||
        ('order' in value && !Number.isFinite(value.order))))) {
      this.failure = new Error(`invalid registration: ${category}/${String(name)}`);
    } else if (this.occupied.has(`${category}/${name}`) || values.some(item => item.name === name)) {
      this.failure = new DuplicateRegistration(category, name);
    }
    if (this.failure) throw this.failure;
    // Retain mutable plug-in state (e.g. a save-point map), but lock its registry key.
    Object.defineProperty(value, 'name', { value: name, writable: false, configurable: false });
    values.push(value);
  }

  public close(): void { this.closed = true; }

  public collect(): Extensions {
    if (this.failure) throw this.failure;
    return this.pending;
  }

  public static names(data: Extensions): string[] {
    return this.categories.flatMap(category => data[category].map(item => `${category}/${item.name}`)).sort();
  }

  public static declared(data: Contributions): string[] {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('invalid contributes');
    for (const key of Object.keys(data)) {
      if (!this.categories.some(category => category === key)) throw new Error('invalid contributes: ' + key);
    }
    return this.categories.flatMap(category => {
      const names = data[category] === undefined ? [] : data[category];
      if (!Array.isArray(names) || names.some(name => typeof name !== 'string' || !name)) {
        throw new Error('invalid contributes: ' + category);
      }
      return [...new Set(names)].map(name => `${category}/${name}`);
    }).sort();
  }

  private static readonly categories = ['attributes', 'commands', 'decorators', 'shapes'] as const;
}
