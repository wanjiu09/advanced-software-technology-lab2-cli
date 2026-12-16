import type { Plugin, PluginContext } from '../../src/api/Plugin.js';
import { StatsCommand } from './StatsCommand.js';

export class StatsPlugin implements Plugin {
  public activate(context: Pick<PluginContext, 'tree' | 'registerCommand'>): void {
    context.registerCommand(new StatsCommand(() => context.tree()));
  }
}
