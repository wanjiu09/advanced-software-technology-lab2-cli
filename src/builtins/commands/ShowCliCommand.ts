import type { Editor, Presentation } from '../../api/Editor.js';
import { CliCommand } from './CliCommand.js';

export class ShowCliCommand extends CliCommand {
  public static readonly commandName = 'show';

  public constructor(private readonly session: Editor, private readonly presenter: Presentation) {
    super(ShowCliCommand.commandName, ['show <id>'], '显示属性明细和父容器。');
  }
  public override execute(args: readonly string[]): readonly string[] {
    const [id] = args;
    if (id === undefined || args.length !== 1) throw new Error('usage: show <id>');
    return this.presenter.show(this.session.show(id));
  }
}
