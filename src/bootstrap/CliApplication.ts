import { ShapePresenter } from '../cli/ShapePresenter.js';
import { BuiltinCommands } from '../builtins/commands/BuiltinCommands.js';
import { BuiltinShapes } from '../builtins/shapes/BuiltinShapes.js';
import { EditorSession } from '../application/EditorSession.js';
import { CommandInterpreter } from '../cli/CommandInterpreter.js';
import { CommandRegistry } from '../cli/CommandRegistry.js';
import { CommandTokenizer } from '../cli/CommandTokenizer.js';
import { Repl } from '../cli/Repl.js';
import { ShapeFactory } from '../domain/ShapeFactory.js';
import { SvgCodec } from '../infrastructure/SvgCodec.js';
import { SvgFileStorage } from '../infrastructure/SvgFileStorage.js';

export class CliApplication {
  public createRepl(input: NodeJS.ReadableStream, output: NodeJS.WritableStream, terminal = false): Repl {
    const registry = new CommandRegistry();
    const factory = new ShapeFactory(new BuiltinShapes().providers());
    const session = new EditorSession(factory, new SvgFileStorage(new SvgCodec(factory)));
    for (const command of new BuiltinCommands().commands(session, registry, new ShapePresenter())) registry.register(command);
    return new Repl(new CommandInterpreter(new CommandTokenizer(), registry), input, output, terminal);
  }
}
