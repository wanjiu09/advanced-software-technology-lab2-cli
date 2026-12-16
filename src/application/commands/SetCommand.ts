import type { ShapeFactory } from '../../domain/ShapeFactory.js';
import type { SvgDocument } from '../../domain/SvgDocument.js';
import type { EditorSession } from '../EditorSession.js';
import { EditCommand } from './EditCommand.js';

export class SetCommand extends EditCommand {
  public constructor(session: EditorSession, private readonly factory: ShapeFactory, private readonly id: string,
    private readonly attribute: string, private readonly value: string) { super(session); }

  protected override apply(document: SvgDocument): void {
    const shape = document.find(this.id);
    const previous = this.attribute === 'text' ? shape.text : shape.attributes[this.attribute];
    const change = this.factory.setAttribute(shape, this.attribute, this.value);
    if (change) {
      this.result = change.summary;
      this.reversedResult = change.undoSummary;
      return;
    }
    this.result = `${shape.kind}#${shape.id} updated: ${this.attribute}=${JSON.stringify(this.value)}`;
    this.reversedResult = `${shape.kind}#${shape.id} updated: ${this.attribute}=${previous === undefined ? '(default)' : JSON.stringify(previous)}`;
  }
}
