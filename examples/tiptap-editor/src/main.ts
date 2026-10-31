/** `<astl-editor>` with everything on: `defineEditor()` with no options gives TipTap and every built-in. */
import { defineEditor, tokensCss } from '@astrolabe/astrolabe/editor';
import './style.css';

defineEditor();

// The page around the editor uses the same tokens: an adopted sheet, which a strict CSP allows.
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
// What the editor hands to the host: the source, after every change.
const show = () => {
  out.textContent = editor.value;
};
editor.addEventListener('astl-editor-change', show);
show();
