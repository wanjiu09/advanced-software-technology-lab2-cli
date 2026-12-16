import type { Command, CommandCatalog } from '../../api/Command.js';
import type { Editor, Presentation } from '../../api/Editor.js';
import { HelpCommand } from './HelpCommand.js';
import { AddToCliCommand } from './AddToCliCommand.js';
import { BackCliCommand } from './BackCliCommand.js';
import { CanvasCliCommand } from './CanvasCliCommand.js';
import { CreateCliCommand } from './CreateCliCommand.js';
import { DeleteCliCommand } from './DeleteCliCommand.js';
import { FrontCliCommand } from './FrontCliCommand.js';
import { GroupCliCommand } from './GroupCliCommand.js';
import { InitCliCommand } from './InitCliCommand.js';
import { MoveCliCommand } from './MoveCliCommand.js';
import { ReadCliCommand } from './ReadCliCommand.js';
import { RedoCliCommand } from './RedoCliCommand.js';
import { SaveCliCommand } from './SaveCliCommand.js';
import { ScaleCliCommand } from './ScaleCliCommand.js';
import { SetCliCommand } from './SetCliCommand.js';
import { ShowCliCommand } from './ShowCliCommand.js';
import { TreeCliCommand } from './TreeCliCommand.js';
import { UndoCliCommand } from './UndoCliCommand.js';
import { UngroupCliCommand } from './UngroupCliCommand.js';

export class BuiltinCommands {
  // Phase 1 lists details in registration order but uses a separate heading order.
  private static readonly entries = [
    [InitCliCommand, 1],
    [CanvasCliCommand, 4],
    [CreateCliCommand, 5],
    [TreeCliCommand, 17],
    [ShowCliCommand, 18],
    [MoveCliCommand, 6],
    [ScaleCliCommand, 7],
    [SetCliCommand, 8],
    [DeleteCliCommand, 9],
    [UndoCliCommand, 15],
    [RedoCliCommand, 16],
    [GroupCliCommand, 10],
    [UngroupCliCommand, 11],
    [AddToCliCommand, 12],
    [FrontCliCommand, 13],
    [BackCliCommand, 14],
    [ReadCliCommand, 2],
    [SaveCliCommand, 3],
  ] as const;

  public static names(): readonly string[] {
    return [...this.entries.map(([Type]) => Type.commandName), HelpCommand.commandName];
  }

  public commands(session: Editor, catalog: CommandCatalog, presenter: Presentation): readonly Command[] {
    const heading = [...BuiltinCommands.entries]
      .sort((a, b) => a[1] - b[1])
      .map(([Type]) => Type.commandName);
    return [
      ...BuiltinCommands.entries.map(([Type]) => new Type(session, presenter)),
      new HelpCommand(catalog, [...heading, HelpCommand.commandName]),
    ];
  }
}
