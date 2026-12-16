import type { Editor } from '../../api/Editor.js';
import { CliCommand } from './CliCommand.js';

export class RedoCliCommand extends CliCommand {
  public static readonly commandName = 'redo';

  public constructor(private readonly session: Editor) {
    super(RedoCliCommand.commandName, ['redo'], '重做已撤销的编辑；新编辑清空重做历史。');
  }
  public override execute(args: readonly string[]): readonly string[] {
    if (args.length !== 0) throw new Error('usage: redo');
    return [this.session.redo()];
  }
}
