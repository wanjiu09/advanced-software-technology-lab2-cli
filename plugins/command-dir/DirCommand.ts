import type { Command } from '../../src/api/Command.js';
import type { DirectoryEntry, DirectoryReader } from './DirectoryReader.js';

export class DirCommand implements Command {
  public readonly name = 'dir';

  public constructor(private readonly reader: DirectoryReader) {}

  public helpLines(): readonly string[] {
    return ['  dir', '    列出当前工作目录的直接子目录和普通文件，包含隐藏项。'];
  }

  public async execute(args: readonly string[]): Promise<readonly string[]> {
    if (args.length > 0) throw new Error('usage: dir');
    const path = this.reader.cwd();
    let entries: readonly DirectoryEntry[];
    try {
      entries = await this.reader.read(path);
    } catch (cause) {
      throw new Error(`cannot read directory: ${path}`, { cause });
    }
    const directories: string[] = [];
    const files: string[] = [];
    for (const { kind, name } of entries) {
      if (name === '.' || name === '..') continue;
      (kind === 'directory' ? directories : files).push(name);
    }
    // The default JS string order is deterministic across locale settings.
    const lines = [
      ...directories.sort().map(name => `[DIR]  ${name}`),
      ...files.sort().map(name => `[FILE]  ${name}`),
    ];
    return lines.length ? lines : ['(empty directory)'];
  }
}
