import {
  ELEMENT_TAG_PATTERN,
  isStyleTemplate,
  type MessageCatalog,
  type SourceCompiler,
  STYLE_TEMPLATE_NAME,
  type StyleTemplate,
  strictUrlPolicy,
  type UrlPolicy,
} from '@astrolabe/core';
import { AstlPlayer } from './player/player.js';
import { refreshStyleTemplateSheet } from './player/templates.js';
import {
  type ElementEntry,
  type ElementRegistration,
  isLazyElement,
  type LazyElement,
  runtime,
} from './runtime.js';

export interface DefinePlayerOptions {
  /**
   * Component elements: a registration is defined right away, a `LazyElement` the first time a view contains its
   * tag.
   */
  readonly elements: readonly ElementEntry[];
  /** More or overriding catalogs (any namespace), e.g. another UI locale. */
  readonly catalogs?: readonly MessageCatalog[];
  /** Enables light-DOM sources (HTML with answers). */
  readonly compileSource?: SourceCompiler;
  /**
   * Which URLs of a view stay when the player mounts it (links, pictures, `url` attributes): the same policy as the
   * engine that compiled the views (`createEngine({ urlPolicy })`), or the player removes what the engine kept.
   * Default `isSafeUrl`. One policy for every player of the page: the last call that passes one sets it. An address
   * stays only when the policy answers `true` (one that throws blocks it).
   */
  readonly urlPolicy?: UrlPolicy;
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
 * Defines `<astl-player>` and the given elements, and registers style templates. Safe to call again: a tag already
 * defined by the same class, a lazy element with the same `load`, or a template already registered as the same
 * object is skipped. A tag taken by another class, by another loader or by the other kind of entry (eager or lazy),
 * or a template name taken by another template, throws (two copies of a bundle would otherwise mix silently).
 */
export function definePlayer(options: DefinePlayerOptions): void {
  const registry = options.registry ?? customElements;
  const classes = new Map<string, CustomElementConstructor>();
  const claim = (tag: string, element: CustomElementConstructor): void => {
    const existing = classes.get(tag) ?? registry.get(tag);
    if (existing !== undefined && existing !== element) {
      throw new Error(`<${tag}> is already defined by another class`);
    }
    classes.set(tag, element);
  };
  const taken = (tag: string) => new Error(`<${tag}> is already registered by another entry`);
  claim(PLAYER_TAG, AstlPlayer);
  const eager: ElementRegistration[] = [];
  const lazy = new Map<string, LazyElement['load']>();
  for (const entry of options.elements) {
    if (isLazyElement(entry)) {
      const tag = String(entry.tag);
      if (!ELEMENT_TAG_PATTERN.test(tag) || tag === PLAYER_TAG) {
        throw new TypeError(`Lazy element <${tag}>: the tag must be a lowercase custom element name`);
      }
      const known = lazy.get(tag) ?? runtime.lazy.get(tag)?.load;
      if (known === entry.load) continue;
      if (known !== undefined || classes.has(tag) || runtime.elements.has(tag)) throw taken(tag);
      lazy.set(tag, entry.load);
    } else {
      const tag = entry.manifest.tag;
      if (lazy.has(tag) || runtime.lazy.has(tag)) throw taken(tag);
      claim(tag, entry.element);
      eager.push(entry);
    }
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
  if (options.urlPolicy !== undefined && typeof options.urlPolicy !== 'function') {
    throw new TypeError('urlPolicy must be a function');
  }
  for (const [tag, element] of classes) if (registry.get(tag) === undefined) registry.define(tag, element);
  for (const registration of eager) runtime.elements.set(registration.manifest.tag, registration);
  for (const [tag, load] of lazy) runtime.lazy.set(tag, { load, registry });
  for (const [name, template] of templates) runtime.styleTemplates.set(name, template);
  if (options.catalogs) runtime.catalogs.push(...options.catalogs);
  if (options.compileSource) runtime.compileSource = options.compileSource;
  if (options.urlPolicy) runtime.urlPolicy = strictUrlPolicy(options.urlPolicy);
  runtime.version++;
  refreshStyleTemplateSheet();
}
