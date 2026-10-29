import {
  isStyleTemplate,
  type MessageCatalog,
  type SourceCompiler,
  STYLE_TEMPLATE_NAME,
  type StyleTemplate,
} from '@astrolabe/core';
import { AstlPlayer } from './player/player.js';
import { refreshStyleTemplateSheet } from './player/templates.js';
import { type ElementRegistration, runtime } from './runtime.js';

export interface DefinePlayerOptions {
  readonly elements: readonly ElementRegistration[];
  /** More or overriding catalogs (any namespace), e.g. another UI locale. */
  readonly catalogs?: readonly MessageCatalog[];
  /** Enables light-DOM sources (HTML with answers). */
  readonly compileSource?: SourceCompiler;
  /**
   * Looks that exercises can pick with `style-template` on `<astl-doc>` or on a component, and hosts with
   * `<astl-player style-template>` (trusted, like the host's own CSS).
   */
  readonly styleTemplates?: readonly StyleTemplate[];
  /** Default: the global `customElements`. */
  readonly registry?: CustomElementRegistry;
}

const PLAYER_TAG = 'astl-player';

/**
 * Defines `<astl-player>` and the given elements under their manifest tags, and registers style templates. Safe to
 * call again: a tag already defined by the same class, or a template already registered as the same object, is
 * skipped; a tag defined by another class or a template name taken by another template throws (two copies of a
 * bundle would otherwise mix silently).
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
  const templates = new Map<string, StyleTemplate>();
  for (const template of options.styleTemplates ?? []) {
    const name = String(template?.name);
    if (!STYLE_TEMPLATE_NAME.test(name)) {
      throw new TypeError(`Style template "${name}": the name must be lowercase kebab-case`);
    }
    // Checked before anything is registered: one broken template must not stop every player from rendering.
    if (!isStyleTemplate(template)) {
      throw new TypeError(`Style template "${name}" needs a version, scopes, messages and string values`);
    }
    const existing = templates.get(template.name) ?? runtime.styleTemplates.get(template.name);
    if (existing !== undefined && existing !== template) {
      throw new Error(`Style template "${template.name}" is already registered`);
    }
    templates.set(template.name, template);
  }
  for (const [tag, element] of classes) if (registry.get(tag) === undefined) registry.define(tag, element);
  for (const registration of options.elements) runtime.elements.set(registration.manifest.tag, registration);
  for (const [name, template] of templates) runtime.styleTemplates.set(name, template);
  if (options.catalogs) runtime.catalogs.push(...options.catalogs);
  if (options.compileSource) runtime.compileSource = options.compileSource;
  runtime.version++;
  refreshStyleTemplateSheet();
}
