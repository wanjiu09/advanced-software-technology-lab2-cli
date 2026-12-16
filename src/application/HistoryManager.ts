import type { UndoableCommand } from './commands/UndoableCommand.js';

/** Only successful commands move stacks; failed edits never discard a redo branch. */
export class HistoryManager {
  private readonly undoStack: UndoableCommand[] = [];
  private readonly redoStack: UndoableCommand[] = [];
  private blocked = false;

  public execute(command: UndoableCommand): string {
    command.execute();
    this.undoStack.push(command);
    this.redoStack.length = 0;
    this.blocked = false;
    return command.summary;
  }

  public undo(): string {
    this.requireAllowed();
    const command = this.undoStack.at(-1);
    if (command === undefined) throw new Error('nothing to undo');
    command.undo();
    this.undoStack.pop();
    this.redoStack.push(command);
    return command.undoSummary;
  }

  public redo(): string {
    this.requireAllowed();
    const command = this.redoStack.at(-1);
    if (command === undefined) throw new Error('nothing to redo');
    command.redo();
    this.redoStack.pop();
    this.undoStack.push(command);
    return command.redoSummary;
  }

  public barrier(): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.blocked = true;
  }

  private requireAllowed(): void {
    if (this.blocked) throw new Error('undo not allowed after io command');
  }
}
