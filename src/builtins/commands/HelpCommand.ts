import type { CommandCatalog } from '../../api/Command.js';
import { CliCommand } from './CliCommand.js';

export class HelpCommand extends CliCommand {
  public static readonly commandName = 'help';

  public constructor(
    private readonly catalog: CommandCatalog,
    private readonly heading: readonly string[] = [],
  ) {
    super(HelpCommand.commandName, ['help'], '显示全部命令与语法。');
  }

  public override execute(args: readonly string[]): readonly string[] {
    if (args.length !== 0) throw new Error('usage: help');
    const remaining = new Set(this.catalog.names());
    const ordered = this.heading.filter(name => remaining.delete(name));
    return [
      `Commands (available: ${[...ordered, ...remaining].join(', ')}):`,
      ...this.catalog.helpLines(),
      '双引号包裹带空格参数；以 # 开头的整行是注释；EOF / Ctrl+D 结束会话。',
    ];
  }
}
