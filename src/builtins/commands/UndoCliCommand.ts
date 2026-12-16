import type { Editor } from '../../api/Editor.js';
import { CliCommand } from './CliCommand.js';

export class UndoCliCommand extends CliCommand {
  public static readonly commandName = 'undo';

  public constructor(private readonly session: Editor) {
    super(UndoCliCommand.commandName, ['undo'], '撤销上一次编辑；文档操作之后禁止。');
  }
  public override execute(args: readonly string[]): readonly string[] {
    if (args.length !== 0) throw new Error('usage: undo');
    return [this.session.undo()];
  }
}
