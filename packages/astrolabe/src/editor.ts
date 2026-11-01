/**
 * `@astl/astrolabe/editor`: `<astl-editor>` with every built-in component, editor descriptor, preview element
 * and look. Only the main entry of `@astl/editor-tiptap`, never its `/tiptap` entry: importing this module
 * never loads TipTap, which `<astl-editor>` imports on demand when it creates its own surface. Hosts that build
 * their own TipTap editor install `@astl/editor-tiptap` and take `astrolabeExtensions` and
 * `createTiptapAdapter` from its `/tiptap` entry.
 */
import { builtInDefinitions } from '@astl/components/definitions';
import { builtInEditors } from '@astl/components/editors';
import { builtInElements } from '@astl/components/elements';
import { createAuthoring, createTextareaAdapter } from '@astl/editor';
import { type DefineEditorOptions, defineEditor as defineBaseEditor } from '@astl/editor-tiptap';
import { builtInStyleTemplates, tokensCss } from '@astl/tokens';

export * from '@astl/core';
export type {
  Authoring,
  AuthoringOptions,
  DescribeOptions,
  Outline,
  OutlineBlock,
  OutlineComponent,
  OutlinePage,
  PreviewResult,
  TextareaAdapter,
  UploadAsset,
  UploadedAsset,
} from '@astl/editor';
export type { DefineEditorOptions } from '@astl/editor-tiptap';
export { AstlEditor } from '@astl/editor-tiptap';
// `tokensCss`: the --astl-* tokens for the page around the editor, with the same themes.
// `createAuthoring`: the kit's logic without the element (validate, outline, preview), Node-safe.
export {
  builtInDefinitions,
  builtInEditors,
  builtInElements,
  builtInStyleTemplates,
  createAuthoring,
  createTextareaAdapter,
  tokensCss,
};

/**
 * The toolbar's default featured inserts: text, a gap, a choice, an ordering task and sorting into groups, then a
 * picture; the other types and every starter are under "More". `featured` replaces it.
 */
export const DEFAULT_FEATURED: readonly string[] = [
  'text',
  'astl-gap',
  'astl-choice',
  'astl-order',
  'astl-categorise',
  'picture',
];

/**
 * Defines `<astl-editor>` with `components: builtInDefinitions`, `styleTemplates: builtInStyleTemplates` and
 * `featured: DEFAULT_FEATURED`, and as `editors` and `elements` the built-in entries of the `components` tags (so a
 * subset of components brings its own editors and elements). An option replaces its default (extend with
 * `[...builtInDefinitions, mine]`); a second call adds.
 */
export function defineEditor(options: Partial<DefineEditorOptions> = {}): void {
  const components = options.components ?? builtInDefinitions;
  const tags = new Set(components.map((definition) => definition.manifest.tag));
  defineBaseEditor({
    styleTemplates: builtInStyleTemplates,
    featured: DEFAULT_FEATURED,
    ...options,
    components,
    editors: options.editors ?? builtInEditors.filter((editor) => tags.has(editor.manifest.tag)),
    elements: options.elements ?? builtInElements.filter((element) => tags.has(element.tag)),
  });
}
