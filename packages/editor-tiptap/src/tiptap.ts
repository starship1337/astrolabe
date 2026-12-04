/**
 * `@astl/editor-tiptap/tiptap`: for hosts that build their own TipTap editor around the authoring kit. A separate
 * entry, because it imports TipTap: the main entry never does, so `<astl-editor>` with another editor never loads it.
 *
 * @packageDocumentation
 */
export { createTiptapAdapter } from './adapter.js';
export type { PictureHooks } from './nodes.js';
export { astrolabeExtensions } from './nodes.js';
export type { PageAction } from './page-actions.js';
export { PAGE_ACTIONS } from './page-actions.js';
