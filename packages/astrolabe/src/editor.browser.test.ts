/**
 * `@astl/astrolabe/editor` with no options: `<astl-editor>` offers every built-in component and look. Importing
 * the entry loads no TipTap, watched on the network (Resource Timing): an editor with a `slot="surface"` textarea
 * never requests a module of TipTap, ProseMirror or the built-in surface. The last case is the control: an editor
 * without an adapter does request them, so the check sees such requests.
 */
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { builtInManifests } from '../../components/src/manifests.js';
import { root, waitFor } from '../../editor/src/testing/kit.js';
import type { AstlEditor } from '../../editor-tiptap/src/element.js';
import { kit, settled } from '../../editor-tiptap/src/testing/editor.js';
import { builtInStyleTemplates, createTextareaAdapter, defineEditor } from './editor.js';

const requested: string[] = [];
const observer = new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) requested.push(entry.name);
});
observer.observe({ type: 'resource', buffered: true });

const TIPTAP = /@tiptap|prosemirror|\/editor-tiptap\/src\/(surface|nodes|adapter|tiptap)\.ts/;
const tiptapRequests = async () => {
  // An entry appears when its fetch ends: time for an import() to start and finish (the control takes far less).
  await new Promise((resolve) => setTimeout(resolve, 1000));
  for (const entry of observer.takeRecords()) requested.push(entry.name);
  return requested.filter((url) => TIPTAP.test(url));
};

const SOURCE = (look: string) =>
  `<astl-doc lang="pl" style-template="${look}"><p>Lis to <astl-gap id="g1" answer="ssak"></astl-gap>.</p></astl-doc>`;

afterEach(() => {
  document.body.replaceChildren();
});

it('defines nothing on import', () => {
  expect(customElements.get('astl-editor')).toBeUndefined();
});

it('with no options offers every built-in and look, and on a textarea surface requests no TipTap module', async () => {
  const textarea = document.createElement('textarea');
  textarea.slot = 'surface';
  textarea.setAttribute('aria-label', 'Source');
  textarea.value = SOURCE('notebook');
  const editor = document.createElement('astl-editor') as AstlEditor;
  editor.append(textarea);
  document.body.append(editor);
  defineEditor();
  editor.adapter = createTextareaAdapter(textarea);
  await settled(editor);

  const { toolbar, menu } = kit(editor);
  const buttons = [...root(menu).querySelectorAll<HTMLElement>('button[data-tag]:not([data-template])')];
  expect(buttons.map((button) => button.dataset.tag)).toEqual(builtInManifests.map((m) => m.tag));
  // No featured inserts by default: the menus, then the views (a textarea has no formatting or history).
  expect([...root(toolbar).querySelectorAll<HTMLElement>('.bar button')].map((b) => b.dataset.id)).toEqual([
    'elements',
    'templates',
    'view-visual',
    'view-source',
  ]);
  expect(editor.authoring.styleTemplates).toEqual(builtInStyleTemplates);
  expect(editor.authoring.validate(SOURCE('notebook')).issues).toEqual([]);
  expect(editor.authoring.validate(SOURCE('calm')).issues.map((issue) => issue.code)).toEqual([
    'STYLE_TEMPLATE_UNKNOWN',
  ]);

  const caret = textarea.value.indexOf('</p>');
  textarea.focus();
  textarea.setSelectionRange(caret, caret);
  textarea.dispatchEvent(new Event('select'));
  await userEvent.click(root(toolbar).querySelector('.bar [data-id="elements"]') as HTMLElement);
  await userEvent.click(
    root(menu).querySelector('[data-tag="astl-choice"]:not([data-template])') as HTMLElement,
  );
  expect(textarea.value).toContain('<astl-choice id="choice-1">');
  expect(editor.value).toBe(textarea.value);
  expect(editor.querySelector('.astl-surface')).toBeNull();
  expect(await tiptapRequests()).toEqual([]);
});

it('without an adapter or a surface child, imports the built-in surface and TipTap (the control)', async () => {
  defineEditor();
  const editor = document.createElement('astl-editor') as AstlEditor;
  document.body.append(editor);
  await waitFor(() => editor.adapter !== null);
  const urls = await tiptapRequests();
  expect(urls.some((url) => url.includes('/editor-tiptap/src/surface.ts'))).toBe(true);
  expect(urls.some((url) => url.includes('@tiptap'))).toBe(true);
});
