import {
  type ComponentManifest,
  isSafeUrl,
  type MessageCatalog,
  type SourceCompiler,
  type StyleTemplate,
  type UrlPolicy,
} from '@astrolabe/core';

/** One component element type for the player: its manifest, element class and message catalogs. */
export interface ElementRegistration {
  readonly manifest: ComponentManifest;
  readonly element: CustomElementConstructor;
  readonly messages: readonly MessageCatalog[];
}

/** Imported the first time a view mounted by <astl-player> contains `tag`; resolves to that tag's registration. */
export interface LazyElement {
  readonly tag: string;
  readonly load: () => Promise<ElementRegistration>;
}

/** A component element for the player: registered right away, or lazily on first use. */
export type ElementEntry = ElementRegistration | LazyElement;

export function isLazyElement(entry: ElementEntry): entry is LazyElement {
  return typeof (entry as Partial<LazyElement>).load === 'function';
}

/** What `definePlayer` registered. Shared by every `<astl-player>` of this module instance. */
export interface PlayerRuntime {
  /** Registrations by tag: eager ones, and lazy ones once loaded. */
  readonly elements: Map<string, ElementRegistration>;
  /** Lazy elements by tag, with the registry `definePlayer` defines them in. */
  readonly lazy: Map<
    string,
    { readonly load: LazyElement['load']; readonly registry: CustomElementRegistry }
  >;
  /** Loads in flight by tag, shared by every player. */
  readonly loading: Map<string, Promise<void>>;
  readonly catalogs: MessageCatalog[];
  /** Style templates by name. */
  readonly styleTemplates: Map<string, StyleTemplate>;
  compileSource: SourceCompiler | null;
  /** The URL policy views are cleaned with: the engine's, so the URLs it kept stay. */
  urlPolicy: UrlPolicy;
  /**
   * Bumped on every registration and every lazy element loaded, so players rebuild cached message tables and the
   * template stylesheet.
   */
  version: number;
}

export const runtime: PlayerRuntime = {
  elements: new Map(),
  lazy: new Map(),
  loading: new Map(),
  catalogs: [],
  styleTemplates: new Map(),
  compileSource: null,
  urlPolicy: isSafeUrl,
  version: 0,
};

/** Loads and defines one lazy element; a failed load is dropped from `loading`, so the next view tries again. */
function loadElement(tag: string): Promise<void> {
  const entry = runtime.lazy.get(tag);
  if (entry === undefined || runtime.elements.has(tag)) return Promise.resolve();
  let pending = runtime.loading.get(tag);
  if (pending === undefined) {
    pending = Promise.resolve()
      .then(() => entry.load())
      .then((registration) => {
        const loaded = registration?.manifest?.tag;
        if (loaded !== tag) throw new Error(`The lazy element for <${tag}> loaded <${String(loaded)}>`);
        const existing = entry.registry.get(tag);
        if (existing === undefined) entry.registry.define(tag, registration.element);
        else if (existing !== registration.element)
          throw new Error(`<${tag}> is already defined by another class`);
        runtime.elements.set(tag, registration);
        runtime.version++;
      })
      .finally(() => runtime.loading.delete(tag));
    runtime.loading.set(tag, pending);
  }
  return pending;
}

/**
 * Loads the lazy elements of these tags that are not loaded yet, in parallel, each at most once at a time for every
 * player. Tags without a lazy element are skipped. Rejects when one fails.
 */
export async function loadElements(tags: Iterable<string>): Promise<void> {
  await Promise.all(Array.from(new Set(tags), loadElement));
}
