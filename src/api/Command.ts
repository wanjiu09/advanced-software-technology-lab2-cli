/** A named CLI action. Only the editor's edit commands participate in undo. */
export interface Command {
  readonly name: string;
  helpLines(): readonly string[];
  execute(args: readonly string[]): readonly string[] | Promise<readonly string[]>;
}

/** Read-only view used by help. Order follows successful registration. */
export interface CommandCatalog {
  names(): readonly string[];
  helpLines(): readonly string[];
}
