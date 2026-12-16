import type { Editor } from '../../api/Editor.js';
import { CliCommand } from './CliCommand.js';

export class FrontCliCommand extends CliCommand {
  public static readonly commandName = 'front';

  public constructor(private readonly session: Editor) {
    super(FrontCliCommand.commandName, ['front <id>'], '移到同级最前景。');
  }
  public override execute(args: readonly string[]): readonly string[] {
    if (args.length !== 1) throw new Error('usage: front <id>');
    return [this.session.front(args[0]!)];
  }
}
