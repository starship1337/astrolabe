import type { ComponentManifest, MessageCatalog, SourceCompiler, StyleTemplate } from '@astrolabe/core';

/** One component element type for the player: its manifest, element class and message catalogs. */
export interface ElementRegistration {
  readonly manifest: ComponentManifest;
  readonly element: CustomElementConstructor;
  readonly messages: readonly MessageCatalog[];
}

/** What `definePlayer` registered. Shared by every `<astl-player>` of this module instance. */
export interface PlayerRuntime {
  readonly elements: Map<string, ElementRegistration>;
  readonly catalogs: MessageCatalog[];
  /** Style templates by name. */
  readonly styleTemplates: Map<string, StyleTemplate>;
  compileSource: SourceCompiler | null;
  /** Bumped on every registration, so players rebuild cached message tables and the template stylesheet. */
  version: number;
}

export const runtime: PlayerRuntime = {
  elements: new Map(),
  catalogs: [],
  styleTemplates: new Map(),
  compileSource: null,
  version: 0,
};
