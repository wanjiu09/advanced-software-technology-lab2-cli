import type { Manifest, Options, Plugin, PluginContext } from '../api/Plugin.js';
import { DuplicateRegistration } from './DuplicateRegistration.js';
import { Registration, type Extensions } from './Registration.js';

/** Only validated batches become visible. Activation order is registration order. */
export class PluginRegistry {
  private readonly batches: Extensions[] = [];
  private readonly occupied: Set<string>;

  public constructor(private readonly tree: PluginContext['tree'], reserved: readonly string[] = []) {
    this.occupied = new Set(reserved);
  }

  public async install(manifest: Manifest, plugin: Plugin, options: Options = {}): Promise<void> {
    const batch = new Registration(this.occupied);
    let registered: string[];
    let declared: string[];
    let entries: Extensions;
    try {
      declared = Registration.declared(manifest.contributes);
      await plugin.activate(batch.context(this.tree), Object.freeze({ ...options }));
      entries = batch.collect();
      registered = Registration.names(entries);
    } catch (error) {
      if (error instanceof DuplicateRegistration) throw error;
      const reason = error instanceof Error ? error.message : typeof error === 'string' ? error : 'unknown error';
      throw new Error(`plugin failed to activate: ${manifest.name} (${reason})`);
    } finally {
      batch.close();
    }
    if (declared.length !== registered.length || declared.some((name, i) => name !== registered[i])) {
      throw new Error(`plugin manifest mismatch: ${manifest.name} (declared: ${declared.join(', ')}, registered: ${registered.join(', ')})`);
    }
    // An asynchronous activation may have yielded to another installation.
    for (const name of registered) {
      if (this.occupied.has(name)) {
        const separator = name.indexOf('/');
        throw new DuplicateRegistration(name.slice(0, separator), name.slice(separator + 1));
      }
    }
    for (const name of registered) this.occupied.add(name);
    this.batches.push(entries);
  }

  public snapshot(): Extensions {
    return {
      shapes: this.batches.flatMap(batch => batch.shapes),
      commands: this.batches.flatMap(batch => batch.commands),
      attributes: this.batches.flatMap(batch => batch.attributes),
      decorators: this.batches.flatMap(batch => batch.decorators),
    };
  }
}
