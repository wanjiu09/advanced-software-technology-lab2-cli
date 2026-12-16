import type { AttributeChange, AttributeHandler } from '../api/AttributeHandler.js';
import type { ShapeAttributes, ShapeBuilder, ShapeProvider } from '../api/ShapeProvider.js';
import type { Shape } from './Shape.js';

export class ShapeFactory implements ShapeBuilder {
  private readonly providers = new Map<string, ShapeProvider>();

  public constructor(providers: readonly ShapeProvider[], private readonly handlers: readonly AttributeHandler[] = []) {
    for (const provider of providers) {
      if (this.providers.has(provider.name)) throw new Error(`duplicate registration: shapes/${provider.name}`);
      this.providers.set(provider.name, provider);
    }
  }

  public extraSyntax(): readonly string[] {
    return [...this.providers.values()].flatMap(provider => provider.syntax ?? []);
  }

  public create(type: string, id: string, attributes: ShapeAttributes = {}): Shape {
    const shape = this.provider(type).create(id, attributes, this);
    this.checkIdentity(shape, type, id);
    shape.validateStructure();
    return shape;
  }

  public parameters(type: string, values: readonly string[]): ShapeAttributes {
    return this.provider(type).parameters(values);
  }

  public created(shape: Shape): string {
    return this.provider(shape.kind).created?.(shape) ?? `${shape.kind}#${shape.id} created`;
  }

  public createSvg(tag: string, id: string, attributes: ShapeAttributes): Shape {
    const { 'data-kind': marker, ...saved } = attributes;
    // A missing extension falls back to the on-disk SVG element, preserving its children.
    const type = marker && this.providers.has(marker) ? marker : tag;
    const shape = this.provider(type).read(id);
    this.checkIdentity(shape, type, id);
    if (shape.tagName !== tag || shape.children.length) {
      throw new Error(`invalid SVG representation for ${type}#${id}`);
    }
    for (const [name, value] of Object.entries(saved)) shape.importAttribute(name, value);
    return shape;
  }

  public setAttribute(shape: Shape, attribute: string, value: string): AttributeChange | void {
    const identity = Object.freeze({ id: shape.id, kind: shape.kind, tagName: shape.tagName });
    const matches = this.handlers.filter(handler => {
      const hit = handler.handles(identity, attribute);
      if (typeof hit !== 'boolean') throw new Error(`invalid attribute match: ${handler.name}`);
      return hit;
    });
    if (matches.length > 1) {
      throw new Error(`attribute handler conflict: ${shape.kind}/${attribute} (${matches.map(h => h.name).join(', ')})`);
    }
    const handler = matches[0];
    if (!handler) return shape.set(attribute, value);
    const result = handler.apply(shape, attribute, value);
    if (result !== undefined && (typeof result?.summary !== 'string' || typeof result?.undoSummary !== 'string')) {
      throw new Error(`invalid attribute result: ${handler.name}`);
    }
    return result;
  }

  private checkIdentity(shape: Shape, type: string, id: string): void {
    if (!shape || shape.id !== id || shape.kind !== type || shape.parent !== null) {
      throw new Error(`invalid shape provider result: ${type}/${id}`);
    }
  }

  private provider(type: string): ShapeProvider {
    const provider = this.providers.get(type);
    if (!provider) throw new Error(`unknown shape type: ${type} (is the plugin loaded?)`);
    return provider;
  }
}
