import type { Plugin, PluginContext } from '../../src/api/Plugin.js';
import { BoxTypeLabel } from './BoxTypeLabel.js';

export class TreeBoxPlugin implements Plugin {
  public activate(ctx: Pick<PluginContext, 'registerDecorator'>): void {
    ctx.registerDecorator(new BoxTypeLabel());
  }
}
