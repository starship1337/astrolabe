/**
 * `@astl/editor-tiptap`: `<astl-editor>`, the authoring kit around a TipTap surface. This entry never imports
 * TipTap: the surface is a dynamic import, made only when no other editor is plugged in. Hosts that build their own
 * TipTap editor take `astrolabeExtensions` and `createTiptapAdapter` from `@astl/editor-tiptap/tiptap`.
 *
 * @packageDocumentation
 */
export type { DefineEditorOptions, EditorHostView } from './define.js';
export { defineEditor } from './define.js';
export { AstlEditor } from './element.js';
export type { PageAction } from './page-actions.js';
export { PAGE_ACTIONS } from './page-actions.js';
