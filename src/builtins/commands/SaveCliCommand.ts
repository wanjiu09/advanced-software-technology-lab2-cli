import type { Editor } from '../../api/Editor.js';
import { CliCommand } from './CliCommand.js';

export class SaveCliCommand extends CliCommand {
  public static readonly commandName = 'save';

  public constructor(private readonly session: Editor) {
    super(SaveCliCommand.commandName, ['save [file.svg]'], '保存 SVG；省略路径时使用当前文件路径。');
  }
  public override async execute(args: readonly string[]): Promise<readonly string[]> {
    if (args.length > 1) throw new Error('usage: save [file.svg]');
    return this.session.save(args[0]);
  }
}
