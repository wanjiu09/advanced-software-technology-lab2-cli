import type { Plugin, PluginContext } from '../../src/api/Plugin.js';
import { DirCommand } from './DirCommand.js';
import { NodeDirectoryReader } from './NodeDirectoryReader.js';

export class DirPlugin implements Plugin {
  public activate(context: Pick<PluginContext, 'registerCommand'>): void {
    context.registerCommand(new DirCommand(new NodeDirectoryReader()));
  }
}
