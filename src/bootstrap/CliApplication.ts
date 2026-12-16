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
import { PluginRegistry } from '../core/PluginRegistry.js';
import { PluginLoader } from '../host/loader/PluginLoader.js';

/** Compose one independent editor per REPL. Plugins never receive the mutable session. */
export class CliApplication {
  private session?: EditorSession;
  private readonly defaults = new BuiltinShapes().providers();
  private readonly plugins = new PluginRegistry(id => {
    if (!this.session) throw new Error('editor unavailable during activation');
    return this.session.tree(id);
  }, [
    ...BuiltinCommands.names().map(name => 'commands/' + name),
    ...this.defaults.map(provider => 'shapes/' + provider.name),
  ]);

  public async configure(args: readonly string[], emit: (message: string) => void): Promise<void> {
    const loader = new PluginLoader(this.plugins, emit);
    if (args.length === 0) {
      const { compose } = await import('../host/compose.js');
      await compose(loader);
    } else if (args.length === 2 && args[0] === '--config') {
      await loader.config(args[1]!);
    } else if (args.length !== 1 || args[0] !== '--no-plugins') {
      emit('error: invalid plugin config');
    }
  }

  public createRepl(input: NodeJS.ReadableStream, output: NodeJS.WritableStream, terminal = false): Repl {
    if (this.session) throw new Error('one application per editor session');
    const extensions = this.plugins.snapshot();
    const registry = new CommandRegistry();
    const factory = new ShapeFactory([...this.defaults, ...extensions.shapes], extensions.attributes);
    const session = new EditorSession(factory, new SvgFileStorage(new SvgCodec(factory)), extensions.decorators,
      message => output.write(message + '\n'));
    this.session = session;
    for (const command of new BuiltinCommands().commands(session, registry, new ShapePresenter())) registry.register(command);
    for (const command of extensions.commands) registry.register(command);
    return new Repl(new CommandInterpreter(new CommandTokenizer(), registry), input, output, terminal);
  }
}
