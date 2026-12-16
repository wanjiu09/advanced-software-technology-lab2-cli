import type { Editor } from '../../api/Editor.js';
import { CliCommand } from './CliCommand.js';

export class DeleteCliCommand extends CliCommand {
  public static readonly commandName = 'delete';

  public constructor(private readonly session: Editor) {
    super(DeleteCliCommand.commandName, ['delete <id>'], '删除图形及其全部子孙。');
  }
  public override execute(args: readonly string[]): readonly string[] {
    if (args.length !== 1) throw new Error('usage: delete <id>');
    return [this.session.delete(args[0]!)];
  }
}
