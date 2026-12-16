import type { Command, CommandCatalog } from '../api/Command.js';

export class CommandRegistry implements CommandCatalog {
  private readonly commands = new Map<string, Command>();

  public register(command: Command): void {
    if (this.commands.has(command.name)) {
      throw new Error(`command already registered: ${command.name}`);
    }
    this.commands.set(command.name, command);
  }

  public names(): readonly string[] {
    return [...this.commands.keys()];
  }

  public async execute(name: string, args: readonly string[]): Promise<readonly string[]> {
    const command = this.commands.get(name);
    if (command === undefined) throw new Error(`unknown command: ${name}`);
    return this.lines(await command.execute(args), name, 'output');
  }

  public helpLines(): readonly string[] {
    return [...this.commands.values()].flatMap(command =>
      this.lines(command.helpLines(), command.name, 'help'));
  }

  private lines(result: unknown, name: string, section: string): readonly string[] {
    if (!Array.isArray(result) || result.some(line => typeof line !== 'string')) {
      throw new Error(`invalid command ${section}: ${name}`);
    }
    return result;
  }
}
