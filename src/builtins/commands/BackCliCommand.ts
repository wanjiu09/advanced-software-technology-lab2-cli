import type { Editor } from '../../api/Editor.js';
import { CliCommand } from './CliCommand.js';

export class BackCliCommand extends CliCommand {
  public static readonly commandName = 'back';

  public constructor(private readonly session: Editor) {
    super(BackCliCommand.commandName, ['back <id>'], '移到同级最后景。');
  }
  public override execute(args: readonly string[]): readonly string[] {
    if (args.length !== 1) throw new Error('usage: back <id>');
    return [this.session.back(args[0]!)];
  }
}
