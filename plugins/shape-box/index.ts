import type { Plugin, PluginContext } from '../../src/api/Plugin.js';
import { BoxAttributes } from './BoxAttributes.js';
import { BoxProvider } from './BoxProvider.js';

export default class BoxPlugin implements Plugin {
  public activate(context: PluginContext): void {
    context.registerShape(new BoxProvider());
    context.registerAttribute(new BoxAttributes());
  }
}
