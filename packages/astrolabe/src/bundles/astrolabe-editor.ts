/**
 * astrolabe-editor.js, for authoring pages: `@astrolabe/astrolabe/editor`, defined on load with every built-in
 * component, editor descriptor, preview element and look. TipTap is a chunk of its own, fetched only when an
 * `<astl-editor>` without an adapter and without a `slot="surface"` child connects; the bundle check keeps it out of
 * the first load.
 */
import { defineEditor } from '../editor.js';

defineEditor();

export * from '../editor.js';
