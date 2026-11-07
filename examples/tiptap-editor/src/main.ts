/** `<astl-editor>` with everything on: `defineEditor()` with no options gives TipTap and every built-in. */
import { defineEditor, loadStyleElements, tokensCss } from '@astl/astrolabe/editor';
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

// "Styles", a view of this page's own: the document's rules, every heading at once and the named styles. Select text
// or put the cursor in a block for the toolbar's font, colours and style menu, which also holds "Block style...".
void loadStyleElements().then(() => {
  const rules = document.createElement('astl-style-rules');
  rules.slot = 'view-styles';
  editor.append(rules);
  const wire = () => Object.assign(rules, { authoring: editor.authoring, adapter: editor.adapter });
  editor.addEventListener('astl-editor-ready', wire);
  void editor.ready.then(wire);
  editor.views = [{ name: 'styles', label: 'Styles' }];
});
// What the editor hands to the host: the source, after every change.
const show = () => {
  out.textContent = editor.value;
};
editor.addEventListener('astl-editor-change', show);
show();
