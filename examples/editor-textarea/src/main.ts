/**
 * The authoring kit over a plain <textarea>: the source is edited as text, the kit adds the insert menu, the
 * inspector, the live issues list and a preview that grades. English UI (`locale: 'pl'` switches it to Polish).
 */
import { createAuthoring, createTextareaAdapter, defineAuthoringElements } from '@astrolabe/editor';
import { createEngine } from '@astrolabe/engine';
import { choiceDefinition } from '@astrolabe/interactions/choice/definition';
import { choiceEditor } from '@astrolabe/interactions/choice/editor';
import { choiceElement } from '@astrolabe/interactions/choice/element';
import { gapDefinition } from '@astrolabe/interactions/gap/definition';
import { gapEditor } from '@astrolabe/interactions/gap/editor';
import { gapElement } from '@astrolabe/interactions/gap/element';
import { tokensCss } from '@astrolabe/tokens';
import './style.css';

const START = `<astl-doc lang="en">
  <astl-page id="animals" label="Animals">
    <p>An elephant is <astl-gap id="gap-1" answer="grey"><astl-alt>gray</astl-alt></astl-gap>.</p>
    <p>A mole lives underground, and an otter lives by the river.</p>
  </astl-page>
</astl-doc>
`;

// The page's own layout uses the same tokens as the kit (the kit elements carry theirs inside).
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

defineAuthoringElements();
const textarea = document.querySelector<HTMLTextAreaElement>('#source');
if (textarea === null) throw new Error('#source is missing');
textarea.value = START;
// Start with the caret before the last full stop, where a gap fits.
const caret = START.indexOf('by the .') + 'by the '.length;
textarea.setSelectionRange(caret, caret);

const adapter = createTextareaAdapter(textarea);
for (const el of document.querySelectorAll('astl-insert-menu, astl-inspector, astl-issues, astl-preview')) {
  Object.assign(el, { authoring, adapter });
}
