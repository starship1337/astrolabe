/**
 * `@astrolabe/astrolabe/editor`: `<astl-editor>` with every built-in component, editor descriptor, preview element
 * and look. Only the main entry of `@astrolabe/editor-tiptap`, never its `/tiptap` entry: importing this module
 * never loads TipTap, which `<astl-editor>` imports on demand when it creates its own surface. Hosts that build
 * their own TipTap editor install `@astrolabe/editor-tiptap` and take `astrolabeExtensions` and
 * `createTiptapAdapter` from its `/tiptap` entry.
 */
import { builtInDefinitions } from '@astrolabe/components/definitions';
import { builtInEditors } from '@astrolabe/components/editors';
import { builtInElements } from '@astrolabe/components/elements';
import { createTextareaAdapter } from '@astrolabe/editor';
import { type DefineEditorOptions, defineEditor as defineBaseEditor } from '@astrolabe/editor-tiptap';
import { builtInStyleTemplates, tokensCss } from '@astrolabe/tokens';

export * from '@astrolabe/core';
export type { TextareaAdapter, UploadAsset, UploadedAsset } from '@astrolabe/editor';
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
 * Defines `<astl-editor>` with `components: builtInDefinitions` and `styleTemplates: builtInStyleTemplates`, and as
 * `editors` and `elements` the built-in entries of the `components` tags (so a subset of components brings its own
 * editors and elements). An option replaces its default (extend with `[...builtInDefinitions, mine]`); a second call
 * adds.
 */
export function defineEditor(options: Partial<DefineEditorOptions> = {}): void {
  const components = options.components ?? builtInDefinitions;
  const tags = new Set(components.map((definition) => definition.manifest.tag));
  defineBaseEditor({
    styleTemplates: builtInStyleTemplates,
    ...options,
    components,
    editors: options.editors ?? builtInEditors.filter((editor) => tags.has(editor.manifest.tag)),
    elements: options.elements ?? builtInElements.filter((element) => tags.has(element.tag)),
  });
}
