import type { EditorDescriptor, EngineOptions } from '@astl/core';
import { defineAuthoringElements, type UploadAsset } from '@astl/editor';
import type { ElementEntry } from '@astl/player';
import { AstlEditor, register } from './element.js';

/** The same option names, types and meanings as `createEngine` and `definePlayer`; the editor makes its own secret. */
export interface DefineEditorOptions extends Omit<EngineOptions, 'secret'> {
  /** Insert menu and inspector entries: one per type authors can add. */
  readonly editors: readonly EditorDescriptor[];
  /** Player elements for the preview, eager or lazy. */
  readonly elements: readonly ElementEntry[];
  /**
   * Stores a picture file and returns its address (it must pass `urlPolicy`): the picture dialog, pasted and dropped
   * pictures and picture fields use it. Without it, pictures are added by address only.
   */
  readonly uploadAsset?: UploadAsset;
  /** Default: the global `customElements`. */
  readonly registry?: CustomElementRegistry;
  /**
   * The toolbar's featured inserts, as buttons before "More": component tags, `tag:template` for a named starter, and
   * `text`, `picture`, `page-break`. A later call's list replaces it; an element's `featured` overrides it. Default:
   * none.
   */
  readonly featured?: readonly string[];
}

const TAG = 'astl-editor';

/**
 * Registers components, editor descriptors, preview elements and looks for every `<astl-editor>`, and defines
 * `<astl-editor>` and the kit elements (nothing is defined on import). A second call adds to the first; a tag or a look
 * name already registered by another object throws, as two copies would otherwise mix silently.
 */
export function defineEditor(options: DefineEditorOptions): void {
  const registry = options.registry ?? customElements;
  const existing = registry.get(TAG);
  if (existing !== undefined && existing !== AstlEditor)
    throw new Error(`<${TAG}> is already defined by another class`);
  // The kit first: if it throws, nothing is registered.
  defineAuthoringElements(registry);
  register(options);
  if (existing === undefined) registry.define(TAG, AstlEditor);
}
