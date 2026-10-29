/**
 * The authoring kit demo: the same wiring as examples/editor-textarea/src/main.ts, with every interaction of
 * `packages/interactions` and the docs site's theme.
 */
import { createAuthoring, createTextareaAdapter, defineAuthoringElements } from '@astrolabe/editor';
import { createEngine } from '@astrolabe/engine';
import { interactionDefinitions, interactionEditors, interactionElements } from './interactions.js';
import { followSiteTheme } from './theme.js';

// The preview compiles in the browser, so this is not a secret: it only keeps preview ids apart from published ones.
const engine = createEngine({ interactions: interactionDefinitions, secret: 'editor-preview-only-key' });
const authoring = createAuthoring({
  engine,
  descriptors: interactionEditors,
  elements: interactionElements,
  locale: 'en',
});

defineAuthoringElements();

for (const root of document.querySelectorAll<HTMLElement>('[data-docs-kit]')) {
  const textarea = root.querySelector('textarea');
  if (textarea === null) continue;
  const caret = Number(textarea.dataset.caret ?? 0);
  textarea.setSelectionRange(caret, caret);
  const adapter = createTextareaAdapter(textarea);
  const elements = [
    ...root.querySelectorAll<HTMLElement>('astl-insert-menu, astl-inspector, astl-issues, astl-preview'),
  ];
  for (const el of elements) Object.assign(el, { authoring, adapter });
  followSiteTheme((theme) => {
    for (const el of elements) {
      el.dataset.theme = theme;
      // The preview passes its theme to its player when it renders.
      (el as HTMLElement & { requestUpdate?: () => void }).requestUpdate?.();
    }
  });
}
