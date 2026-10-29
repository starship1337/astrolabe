/** `<astl-editor>` with every built-in component: TipTap, the insert menu, the inspector, the issues and the preview. */
import { builtInDefinitions } from '@astrolabe/components/definitions';
import { builtInEditors } from '@astrolabe/components/editors';
import { builtInElements } from '@astrolabe/components/elements';
import { defineEditor } from '@astrolabe/editor-tiptap';
import { builtInStyleTemplates, tokensCss } from '@astrolabe/tokens';
import './style.css';

defineEditor({
  components: builtInDefinitions,
  editors: builtInEditors,
  elements: builtInElements,
  styleTemplates: builtInStyleTemplates,
});

// The page's own layout uses the tokens too: an adopted sheet, which a strict CSP allows.
const page = new CSSStyleSheet();
page.replaceSync(tokensCss(':root'));
document.adoptedStyleSheets = [...document.adoptedStyleSheets, page];

const editor = document.querySelector('astl-editor');
const out = document.querySelector('#source-out');
if (editor === null || out === null) throw new Error('astl-editor or #source-out is missing');
editor.value = `<astl-doc lang="en"><astl-page id="animals" label="Animals">
<p>An elephant is <astl-gap id="gap-1" answer="grey"><astl-alt>gray</astl-alt></astl-gap>.</p>
<p>A mole lives underground, and an otter lives by the river.</p>
</astl-page></astl-doc>`;
// What the editor hands to the host: the content format, after every change.
const show = () => {
  out.textContent = editor.value;
};
editor.addEventListener('astl-editor-change', show);
show();
