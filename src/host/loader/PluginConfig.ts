import { readFileSync } from 'node:fs';
import type { Options } from '../../api/Plugin.js';

export interface Specification {
  readonly module: string;
  readonly enabled?: boolean;
  readonly options?: Options;
}

export class PluginConfig {
  private static record(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  public static read(file: string): Specification[] {
    const raw: unknown = JSON.parse(readFileSync(file, 'utf8'));
    if (!this.record(raw) || !Array.isArray(raw.plugins) || Object.keys(raw).some(k => k !== 'plugins')) {
      throw new Error('invalid plugin config');
    }
    // Validate the whole file before evaluating even the first module.
    return raw.plugins.map((item: unknown) => {
      if (!this.record(item) || Object.keys(item).some(k => !['module', 'enabled', 'options'].includes(k)) ||
        typeof item.module !== 'string' || !item.module.trim() ||
        ('enabled' in item && typeof item.enabled !== 'boolean') ||
        ('options' in item && !this.record(item.options))) throw new Error('invalid plugin config');
      return { module: item.module, enabled: item.enabled !== false, options: this.record(item.options) ? item.options : {} };
    });
  }
}
