import type { Editor } from '../../api/Editor.js';
import { CliCommand } from './CliCommand.js';

export class AddToCliCommand extends CliCommand {
  public static readonly commandName = 'addto';

  public constructor(private readonly session: Editor) {
    super(AddToCliCommand.commandName, ['addto <gid> <id>'], '将已有图形移入容器末尾。');
  }
  public override execute(args: readonly string[]): readonly string[] {
    if (args.length !== 2) throw new Error('usage: addto <gid> <id>');
    return [this.session.addto(args[0]!, args[1]!)];
  }
}
