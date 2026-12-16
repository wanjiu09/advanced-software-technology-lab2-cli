import type { Plugin, PluginContext } from '../../src/api/Plugin.js';
import { ModifiedStar } from './ModifiedStar.js';

export class TreeStarPlugin implements Plugin {
  public activate(ctx: Pick<PluginContext, 'registerDecorator'>): void {
    ctx.registerDecorator(new ModifiedStar());
  }
}
