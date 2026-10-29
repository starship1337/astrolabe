import type { MessageCatalog } from '@astrolabe/core';
import { AstlPlayer } from './player/player.js';
import { type ElementRegistration, runtime, type SourceCompiler } from './runtime.js';

export interface DefinePlayerOptions {
  readonly elements: readonly ElementRegistration[];
  /** More or overriding catalogs (any namespace), e.g. another UI locale. */
  readonly catalogs?: readonly MessageCatalog[];
  /** Enables light-DOM sources (HTML with answers). */
  readonly compileSource?: SourceCompiler;
  /** Default: the global `customElements`. */
  readonly registry?: CustomElementRegistry;
}

const PLAYER_TAG = 'astl-player';

/**
 * Defines `<astl-player>` and the given elements under their manifest tags. Safe to call again: a tag already
 * defined by the same class is skipped; a tag defined by another class throws (two copies of a bundle would
 * otherwise mix silently).
 */
export function definePlayer(options: DefinePlayerOptions): void {
  const registry = options.registry ?? customElements;
  const wanted: [string, CustomElementConstructor][] = [
    [PLAYER_TAG, AstlPlayer],
    ...options.elements.map((r): [string, CustomElementConstructor] => [r.manifest.tag, r.element]),
  ];
  const classes = new Map<string, CustomElementConstructor>();
  for (const [tag, element] of wanted) {
    const existing = classes.get(tag) ?? registry.get(tag);
    if (existing !== undefined && existing !== element) {
      throw new Error(`<${tag}> is already defined by another class`);
    }
    classes.set(tag, element);
  }
  for (const [tag, element] of classes) if (registry.get(tag) === undefined) registry.define(tag, element);
  for (const registration of options.elements) runtime.elements.set(registration.manifest.tag, registration);
  if (options.catalogs) runtime.catalogs.push(...options.catalogs);
  if (options.compileSource) runtime.compileSource = options.compileSource;
  runtime.version++;
}
