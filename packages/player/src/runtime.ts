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
 * - `lang`: content language of the source (filled from the page when the `<astl-doc>` has none);
 * - `locale`: UI locale of the asking player, for the messages of a failed compile.
 * A failed compile throws; the Error message (plain text, one issue per line) is shown to the author.
 */
export type SourceCompiler = (
  source: string,
  context: { readonly lang: string; readonly locale: string },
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
