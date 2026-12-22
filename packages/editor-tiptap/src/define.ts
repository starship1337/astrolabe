import type { EditorDescriptor, EngineOptions, MessageCatalog } from '@astl/core';
import {
  defineAuthoringElements,
  type EditorFont,
  type EditorStylePreset,
  type MathNotation,
  type PickPicture,
  type ToolbarLayout,
  type UploadAsset,
} from '@astl/editor';
import type { ElementEntry } from '@astl/player';
import { AstlEditor, register } from './element.js';
import type { PageAction } from './page-actions.js';

/** The same option names, types and meanings as `createEngine` and `definePlayer`; the editor makes its own secret. */
export interface DefineEditorOptions extends Omit<EngineOptions, 'secret'> {
  /** Insert menu and inspector entries: one per type authors can add. */
  readonly editors: readonly EditorDescriptor[];
  /** Player elements for the preview, eager or lazy. */
  readonly elements: readonly ElementEntry[];
  /**
   * Stores a picture file and returns its address (it must pass `urlPolicy`): the picture dialog, pasted and dropped
   * pictures and picture fields use it. Without it, pictures are added by address only (or from `pickPicture`).
   * Reject with `UploadRefused` to tell the author why.
   */
  readonly uploadAsset?: UploadAsset;
  /**
   * Opens the host's own picture library and gives the chosen picture (its address must pass `urlPolicy`), or null:
   * the picture dialog and picture fields offer it beside the upload. The picture dialog closes while the library is
   * open, keeping what the author typed, so a modal of the host's own takes the pointer and the keys.
   */
  readonly pickPicture?: PickPicture;
  /**
   * The notation of formulas the formula dialog writes ("Formula" in the insert menu, a formula on the surface changed):
   * `latex` writes `<astl-latex>` and takes no MathML, `mathml` writes `<math>` (what is typed, converted) and keeps
   * MathML pasted into the field, `both` writes what is typed as LaTeX and keeps pasted MathML. A later call's value
   * replaces it. Default: `both`.
   */
  readonly mathNotation?: MathNotation;
  /**
   * Catalogs only the insert menus show (their one-line descriptions), loaded when a menu first opens;
   * `@astl/astrolabe` passes the built-in ones. Default: none (the menus show the names alone).
   */
  readonly menuMessages?: () => Promise<readonly MessageCatalog[]>;
  /**
   * The fonts the toolbar and the style form offer, in order: a name and a CSS stack the style allow-list keeps (any
   * other throws). A later call's list replaces it. Default: `DEFAULT_FONTS`, stacks every system has.
   */
  readonly fonts?: readonly EditorFont[];
  /**
   * The ready styles the style menu and the style form offer, in order; `[]`: none. A name `isStyleName` refuses, a
   * declaration the style allow-list refuses or a name given twice throws. A later call's list replaces it. Default:
   * `DEFAULT_STYLES`.
   */
  readonly styles?: readonly EditorStylePreset[];
  /** Default: the global `customElements`. */
  readonly registry?: CustomElementRegistry;
  /**
   * The toolbar's featured inserts, as buttons before "Elements": component tags, `tag:template` for a named starter,
   * and `text`, `picture`, `page-break`. A later call's list replaces it; an element's `featured` overrides it.
   * Default: none.
   */
  readonly featured?: readonly string[];
  /**
   * The host's views, after "Visual" and "HTML" in the view switch: each shows the host's content in the slot
   * `view-<name>` in place of the editor. A later call's list replaces it; an element's `views` overrides it.
   * Default: none.
   */
  readonly views?: readonly EditorHostView[];
  /**
   * The toolbar's items and their order: groups of item names (`TOOLBAR_ITEMS`), a rule between groups; an item not
   * named is not drawn. A later call's layout replaces it; an element's `toolbarLayout` overrides it. Default:
   * `DEFAULT_TOOLBAR_LAYOUT`.
   */
  readonly toolbarLayout?: ToolbarLayout;
  /**
   * The controls of each page's head on the TipTap surface, in order: `add-title`, `check`, `paper`, `join`, `delete`;
   * one not listed is not drawn. A reference sheet's head takes `paper` and `delete` from it. A later call's list
   * replaces it; an element's `pageActions` overrides it. Default: `PAGE_ACTIONS`, all five.
   */
  readonly pageActions?: readonly PageAction[];
}

/** A host view of `<astl-editor>`: its name (lower-case letters, digits and dashes) and its label in the switch. */
export interface EditorHostView {
  readonly name: string;
  readonly label: string;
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
