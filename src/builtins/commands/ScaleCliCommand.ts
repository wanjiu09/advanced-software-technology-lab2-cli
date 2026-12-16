import type { Editor } from '../../api/Editor.js';
import { CliCommand } from './CliCommand.js';

export class ScaleCliCommand extends CliCommand {
  public static readonly commandName = 'scale';

  public constructor(private readonly session: Editor) {
    super(ScaleCliCommand.commandName, ['scale <id> <factor>'], '等比缩放位置和尺寸，factor 必须为正。');
  }
  public override execute(args: readonly string[]): readonly string[] {
    if (args.length !== 2) throw new Error('usage: scale <id> <factor>');
    return [this.session.scale(args[0]!, args[1]!)];
  }
}
