import type { Checker, InteractionManifest, MessageCatalog } from '@astrolabe/core';

/** One interaction element type for the player: its manifest, element class and message catalogs. */
export interface ElementRegistration {
  readonly manifest: InteractionManifest;
  readonly element: CustomElementConstructor;
  readonly messages: readonly MessageCatalog[];
}

/**
 * Turns source HTML (with answers) into a view and a checker for it. Registered by bundles that ship the engine
 * (the HTML-with-answers mode); the player itself never holds answer logic.
 */
export type SourceCompiler = (
  source: string,
  context: { readonly lang: string },
) => Promise<{ readonly view: string; readonly checker: Checker }>;

/** What `definePlayer` registered. Shared by every `<astl-player>` of this module instance. */
export interface PlayerRuntime {
  readonly elements: Map<string, ElementRegistration>;
  readonly catalogs: MessageCatalog[];
  compileSource: SourceCompiler | null;
  /** Bumped on every registration, so players rebuild cached message tables. */
  version: number;
}

export const runtime: PlayerRuntime = { elements: new Map(), catalogs: [], compileSource: null, version: 0 };
