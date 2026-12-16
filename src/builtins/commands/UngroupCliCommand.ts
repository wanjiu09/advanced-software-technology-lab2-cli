import type { Editor } from '../../api/Editor.js';
import { CliCommand } from './CliCommand.js';

export class UngroupCliCommand extends CliCommand {
  public static readonly commandName = 'ungroup';

  public constructor(private readonly session: Editor) {
    super(UngroupCliCommand.commandName, ['ungroup <gid>'], '解散非根级容器，子图形提升到原位置。');
  }
  public override execute(args: readonly string[]): readonly string[] {
    if (args.length !== 1) throw new Error('usage: ungroup <gid>');
    return [this.session.ungroup(args[0]!)];
  }
}
