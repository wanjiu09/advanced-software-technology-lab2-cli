import type { TreeDecorator, TreeLabel } from '../api/TreeDecorator.js';
import type { ShapeView } from '../application/ShapeView.js';

export class ShapePresenter {
  public tree(view: ShapeView, decorators: readonly TreeDecorator[] = []): readonly string[] {
    const labels = [...decorators]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((decorator) => this.prepare(decorator, view));
    const lines = [this.line(view, labels)];
    this.children(view.children, '', lines, labels);
    return lines;
  }

  public show(view: ShapeView): readonly string[] {
    const geometry = view.geometryNames.map((name) => `${name}=${view.attributes[name]}`).join(' ');
    return [
      `${view.kind}#${view.id}  parent=${view.parent ?? 'none'}`,
      ...(geometry ? [`  ${geometry}`] : []),
      ...Object.entries(view.attributes).filter(([name]) => name !== 'id' && !view.geometryNames.includes(name))
        .map(([name, value]) => `  ${name}=${value}`),
      ...(view.text === undefined ? [] : [`  text=${JSON.stringify(view.text)}`]),
    ];
  }

  private prepare(decorator: TreeDecorator, view: ShapeView): TreeLabel {
    const label = decorator.labels(view);
    if (typeof label !== 'function') throw new Error(`invalid tree decorator: ${decorator.name}`);
    return (node) => {
      const text = label(node);
      if (text === undefined) return undefined;
      if (typeof text !== 'string' || !text || text.trim() !== text || /[\r\n\u2028\u2029]/u.test(text)) {
        throw new Error(`invalid tree decorator: ${decorator.name}`);
      }
      return text;
    };
  }

  private line(view: ShapeView, labels: readonly TreeLabel[]): string {
    const title = view.id === undefined
      ? `svg (${view.attributes.width}x${view.attributes.height})`
      : this.summary(view);
    const suffixes = labels.map((label) => label(view)).filter((value) => value !== undefined);
    return [title, ...suffixes].join(' ');
  }

  private summary(view: ShapeView): string {
    const paired = view.text !== undefined || view.points.length > 1;
    const properties = Object.entries(view.attributes)
      .filter(([name]) => name !== 'id' && !(paired && view.geometryNames.includes(name)))
      .map(([name, value]) => `${name === 'width' ? 'w' : name === 'height' ? 'h' : name}=${value}`);
    if (paired) properties.unshift(view.points.map(([x, y]) => `(${x},${y})`).join(' -> '));
    if (view.text !== undefined) properties.splice(1, 0, JSON.stringify(view.text));
    return [`${view.tagName}#${view.id}`, ...properties].join(' ');
  }

  private children(views: readonly ShapeView[], prefix: string, lines: string[], labels: readonly TreeLabel[]): void {
    views.forEach((view, index) => {
      const last = index === views.length - 1;
      lines.push(`${prefix}${last ? '└── ' : '├── '}${this.line(view, labels)}`);
      this.children(view.children, `${prefix}${last ? '    ' : '│   '}`, lines, labels);
    });
  }
}
