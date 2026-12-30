/**
 * The authoring kit demo: the same wiring as examples/editor-textarea/src/main.ts (`<astl-editor>` with a textarea
 * in its surface slot), with every component of `packages/components` and the docs site's theme.
 */
import { createTextareaAdapter } from '@astl/editor';
import { defineEditor } from '@astl/editor-tiptap';
import { builtInStyleTemplates } from '@astl/tokens';
import { filesInMemory } from '../examples/files/memory-store.js';
import { componentDefinitions, componentEditors, componentElements } from './components.js';
import { followSiteTheme } from './theme.js';

defineEditor({
  components: componentDefinitions,
  editors: componentEditors,
  elements: componentElements,
  styleTemplates: builtInStyleTemplates,
});

for (const root of document.querySelectorAll<HTMLElement>('[data-docs-kit]')) {
  const editor = root.querySelector('astl-editor');
  const textarea = editor?.querySelector('textarea');
  if (!editor || !textarea) continue;
  const caret = Number(textarea.dataset.caret ?? 0);
  textarea.setSelectionRange(caret, caret);
  editor.adapter = createTextareaAdapter(textarea);
  editor.fileStore = filesInMemory();
  followSiteTheme((theme) => {
    editor.theme = theme;
  });
}
