/**
 * TipTap 3 with the Astrolabe authoring kit: nodes from the manifests (nodes.ts), an EditorAdapter (adapter.ts) and
 * the kit elements around the editor. English UI (`locale: 'pl'` switches it to Polish).
 */
import { createAuthoring, defineAuthoringElements } from '@astrolabe/editor';
import { createEngine } from '@astrolabe/engine';
import { choiceDefinition } from '@astrolabe/interactions/choice/definition';
import { choiceEditor } from '@astrolabe/interactions/choice/editor';
import { choiceElement } from '@astrolabe/interactions/choice/element';
import { gapDefinition } from '@astrolabe/interactions/gap/definition';
import { gapEditor } from '@astrolabe/interactions/gap/editor';
import { gapElement } from '@astrolabe/interactions/gap/element';
import { tokensCss } from '@astrolabe/tokens';
import { Editor } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';
import { createTiptapAdapter } from './adapter.js';
import { docNode, interactionNodes, pageNode } from './nodes.js';
import './style.css';

const START = `<astl-doc lang="en"><astl-page id="animals" label="Animals">
<p>An elephant is <astl-gap id="gap-1" answer="grey"><astl-alt>gray</astl-alt></astl-gap>.</p>
<p>A mole lives underground, and an otter lives by the river.</p>
</astl-page></astl-doc>`;

const tokens = document.createElement('style');
tokens.textContent = tokensCss(':root');
document.head.prepend(tokens);

// The preview compiles in the browser, so this is not a secret: it only keeps preview ids apart from published ones.
const engine = createEngine({
  interactions: [gapDefinition, choiceDefinition],
  secret: 'editor-preview-only-key',
});
const authoring = createAuthoring({
  engine,
  descriptors: [gapEditor, choiceEditor],
  elements: [gapElement, choiceElement],
  locale: 'en',
});
const label = (tag: string) => {
  const descriptor = authoring.descriptor(tag);
  return descriptor === null ? tag : authoring.t(descriptor.manifest.messages, descriptor.label);
};

const mount = document.querySelector('#editor');
if (mount === null) throw new Error('#editor is missing');
const editor = new Editor({
  element: mount,
  extensions: [
    // Only what the content format allows: no code blocks, rules, links or a trailing paragraph outside the pages.
    StarterKit.configure({
      document: false,
      codeBlock: false,
      horizontalRule: false,
      link: false,
      trailingNode: false,
      heading: { levels: [2, 3, 4] },
    }),
    docNode,
    pageNode('Page title'),
    ...interactionNodes(engine.manifests, label),
  ],
  editorProps: {
    attributes: { 'aria-label': 'Exercise content', role: 'textbox', 'aria-multiline': 'true' },
  },
});

const adapter = createTiptapAdapter(editor, engine.manifests);
adapter.setSource(START);
// Start with the cursor before the last full stop (the end of the last paragraph is two positions before the end
// of the document: one for the paragraph, one for the page), where a gap fits.
editor.commands.setTextSelection(editor.state.doc.content.size - 3);

defineAuthoringElements();
for (const el of document.querySelectorAll('astl-insert-menu, astl-inspector, astl-issues, astl-preview')) {
  Object.assign(el, { authoring, adapter });
}

// What the adapter hands to the kit: the content format, serialised on every change.
const out = document.querySelector('#source-out');
const show = () => {
  if (out !== null) out.textContent = adapter.getSource();
};
adapter.onChange(show);
show();
