import type { Editor, Presentation } from '../../api/Editor.js';
import { CliCommand } from './CliCommand.js';

export class TreeCliCommand extends CliCommand {
  public static readonly commandName = 'tree';

  public constructor(private readonly session: Editor, private readonly presenter: Presentation) {
    super(TreeCliCommand.commandName, ['tree [id]'], '显示全文档或指定图形的结构树和关键属性。');
  }
  public override execute(args: readonly string[]): readonly string[] {
    if (args.length > 1) throw new Error('usage: tree [id]');
    return this.presenter.tree(this.session.tree(args[0]), this.session.decorators);
  }
}
