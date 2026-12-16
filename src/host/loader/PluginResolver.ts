import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve as resolveModule } from 'import-meta-resolve';
import type { Manifest } from '../../api/Plugin.js';

export class PluginResolver {
  public entry(specifier: string, config: string): string | undefined {
    if (specifier.startsWith('.') || isAbsolute(specifier)) {
      const path = resolve(dirname(config), specifier);
      if (!existsSync(path)) return undefined;
      if (!statSync(path).isDirectory()) return path;
      const info = this.read(join(path, 'package.json'));
      // Configured folders use package.json#main. Bare package names use ESM exports.
      const entry = resolve(path, info.main ?? 'index.js');
      return existsSync(entry) && statSync(entry).isFile() ? entry : undefined;
    }
    try {
      const url = resolveModule(specifier, pathToFileURL(config).href);
      const path = fileURLToPath(url);
      return existsSync(path) ? path : undefined;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ERR_MODULE_NOT_FOUND') return undefined;
      throw error;
    }
  }

  public manifest(entry: string): Manifest {
    let directory = dirname(entry);
    for (;;) {
      const path = join(directory, 'package.json');
      if (existsSync(path)) {
        const metadata = JSON.parse(readFileSync(path, 'utf8'));
        // A nested ESM boundary may declare only "type"; the manifest is at package level.
        if (Object.keys(metadata).some(key => key !== 'type')) return this.read(path);
      }
      const parent = dirname(directory);
      if (parent === directory || parent.endsWith('/node_modules')) throw new Error('missing package.json');
      directory = parent;
    }
  }

  private read(path: string): Manifest & { main?: string } {
    const raw = JSON.parse(readFileSync(path, 'utf8'));
    if (typeof raw?.name !== 'string' || !raw.name.trim()) throw new Error('missing package name');
    return { ...raw, contributes: raw.contributes === undefined ? {} : raw.contributes };
  }
}
