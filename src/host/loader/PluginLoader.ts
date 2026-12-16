import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Options, Plugin } from '../../api/Plugin.js';
import type { PluginRegistry } from '../../core/PluginRegistry.js';
import { PluginConfig } from './PluginConfig.js';
import { PluginResolver } from './PluginResolver.js';

export class PluginLoader {
  private readonly resolver = new PluginResolver();

  public constructor(
    private readonly registry: PluginRegistry,
    private readonly emit: (message: string) => void,
  ) {}

  public async config(path: string): Promise<void> {
    const config = resolve(path);
    let specs;
    try { specs = PluginConfig.read(config); }
    catch { return this.error('invalid plugin config'); }
    for (const spec of specs) {
      if (spec.enabled === false) continue;
      let entry;
      try { entry = this.resolver.entry(spec.module, config); }
      catch (error) { this.failure(spec.module, error); continue; }
      if (!entry) { this.error('plugin not found: ' + spec.module); continue; }
      await this.load(spec.module, entry, () => import(pathToFileURL(entry).href), spec.options);
    }
  }

  public async code(entry: URL, load: () => Promise<{ default: Plugin | (new () => Plugin) }>, options?: Options): Promise<void> {
    const path = fileURLToPath(entry);
    await this.load(path, path, load, options);
  }

  private async load(specifier: string, path: string, evaluate: () => Promise<{ default?: unknown }>, options?: Options): Promise<void> {
    let name = specifier;
    try {
      if (!statSync(path, { throwIfNoEntry: false })?.isFile()) return this.error('plugin not found: ' + specifier);
      const manifest = this.resolver.manifest(path);
      name = manifest.name;
      const module = await evaluate();
      if (module.default === undefined) return this.error('plugin has no default export: ' + specifier);
      const exported = module.default;
      const plugin = typeof exported === 'function' ? new (exported as new () => Plugin)() : exported as Plugin;
      try { await this.registry.install(manifest, plugin, options); }
      catch (error) { this.error(error instanceof Error ? error.message : typeof error === 'string' ? error : 'unknown error'); }
    } catch (error) {
      // Resolution already succeeded. A missing transitive dependency is an activation failure.
      this.failure(name, error);
    }
  }

  private failure(name: string, error: unknown): void {
    this.error(`plugin failed to activate: ${name} (${error instanceof Error ? error.message : typeof error === 'string' ? error : 'unknown error'})`);
  }

  private error(message: string): void {
    this.emit('error: ' + message.replace(/[\r\n\u2028\u2029]+/gu, ' '));
  }
}
