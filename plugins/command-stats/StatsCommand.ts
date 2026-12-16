import type { Command } from '../../src/api/Command.js';
import type { ShapeView } from '../../src/application/ShapeView.js';
import { ShapeStatistics } from './ShapeStatistics.js';

export class StatsCommand implements Command {
  public readonly name = 'stats';

  public constructor(private readonly tree: () => ShapeView) {}

  public helpLines(): readonly string[] {
    return ['  stats', '    按首次出现顺序统计叶子图形类型、总数及容器数量。'];
  }

  public execute(args: readonly string[]): readonly string[] {
    if (args.length > 0) throw new Error('usage: stats');
    const stats = new ShapeStatistics();
    for (const child of this.tree().children) stats.include(child);
    return [stats.summary()];
  }
}
