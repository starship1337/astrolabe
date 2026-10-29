/**
 * `astrolabe/editor`: `<astl-editor>` with every built-in component, editor descriptor, preview element and look.
 * Only the main entry of `@astrolabe/editor-tiptap`, never its `/tiptap` entry: importing this module never loads
 * TipTap, which `<astl-editor>` imports on demand when it creates its own surface. Hosts that build their own TipTap
 * editor install `@astrolabe/editor-tiptap` and take `astrolabeExtensions` and `createTiptapAdapter` from its
 * `/tiptap` entry.
 */
import { builtInDefinitions } from '@astrolabe/components/definitions';
import { builtInEditors } from '@astrolabe/components/editors';
import { builtInElements } from '@astrolabe/components/elements';
import { createTextareaAdapter } from '@astrolabe/editor';
import { type DefineEditorOptions, defineEditor as defineBaseEditor } from '@astrolabe/editor-tiptap';
import { builtInStyleTemplates, tokensCss } from '@astrolabe/tokens';

export * from '@astrolabe/core';
export type { TextareaAdapter } from '@astrolabe/editor';
export type { DefineEditorOptions } from '@astrolabe/editor-tiptap';
export { AstlEditor } from '@astrolabe/editor-tiptap';
// `tokensCss`: the --astl-* tokens for the page around the editor, with the same themes.
export {
  builtInDefinitions,
  builtInEditors,
  builtInElements,
  builtInStyleTemplates,
  createTextareaAdapter,
  tokensCss,
};

/**
 * Defines `<astl-editor>` with `components: builtInDefinitions`, `editors: builtInEditors`, `elements: builtInElements`
 * and `styleTemplates: builtInStyleTemplates`. An option replaces its default (extend with
 * `[...builtInDefinitions, mine]`); a second call adds.
 */
export function defineEditor(options: Partial<DefineEditorOptions> = {}): void {
  defineBaseEditor({
    components: builtInDefinitions,
    editors: builtInEditors,
    elements: builtInElements,
    styleTemplates: builtInStyleTemplates,
    ...options,
  });
}
