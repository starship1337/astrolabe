/**
 * `@astrolabe/editor-tiptap`: `<astl-editor>`, the authoring kit around a TipTap surface. This entry never imports
 * TipTap: the surface is a dynamic import, made only when no other editor is plugged in. Hosts that build their own
 * TipTap editor take `astrolabeExtensions` and `createTiptapAdapter` from `@astrolabe/editor-tiptap/tiptap`.
 *
 * @packageDocumentation
 */
export type { DefineEditorOptions } from './define.js';
export { defineEditor } from './define.js';
export { AstlEditor } from './element.js';
