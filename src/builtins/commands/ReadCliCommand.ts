import type { Editor } from '../../api/Editor.js';
import { CliCommand } from './CliCommand.js';

export class ReadCliCommand extends CliCommand {
  public static readonly commandName = 'read';

  public constructor(private readonly session: Editor) {
    super(ReadCliCommand.commandName, ['read <file.svg>'], '读入 SVG，缺失 id 时补全并警告。');
  }
  public override async execute(args: readonly string[]): Promise<readonly string[]> {
    if (args.length !== 1) throw new Error('usage: read <file.svg>');
    return this.session.read(args[0]!);
  }
}
