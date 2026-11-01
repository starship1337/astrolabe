/**
 * With another editor plugged in, TipTap is never loaded: watched on the network (Resource Timing), no module of
 * TipTap, ProseMirror or the built-in surface is requested. The last case is the control: an editor without an adapter
 * does request them, so the check sees such requests. This file imports only the main entry.
 */
import type { EditorAdapter } from '@astl/core';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, waitFor } from '../../editor/src/testing/kit.js';
import { createTextareaAdapter } from '../../editor/src/textarea.js';
import { type AstlEditor, defineEditor } from './index.js';
import { builtIns, kit, openMenu, settled } from './testing/editor.js';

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

afterEach(() => {
  document.body.replaceChildren();
});

function editorWith(child: HTMLElement | null, adapter: EditorAdapter | null): AstlEditor {
  defineEditor(builtIns);
  const editor = document.createElement('astl-editor');
  if (child !== null) editor.append(child);
  editor.adapter = adapter;
  document.body.append(editor);
  return editor;
}

function textarea(): HTMLTextAreaElement {
  const el = document.createElement('textarea');
  el.slot = 'surface';
  el.setAttribute('aria-label', 'Source');
  el.value = '<astl-doc lang="en"><p>A dog.</p></astl-doc>';
  return el;
}

// First in this file: nothing is defined yet.
it('with an adapter set before the element is defined (as frameworks do), requests no TipTap module', async () => {
  // The host's editor sits elsewhere on the page: no slot="surface" child tells the element anything.
  const source = document.body.appendChild(textarea());
  const editor = document.createElement('astl-editor') as AstlEditor;
  editor.adapter = createTextareaAdapter(source);
  document.body.append(editor);
  defineEditor(builtIns);
  await settled(editor);
  expect(editor.adapter).not.toBeNull();
  expect(editor.value).toBe(source.value);
  expect(editor.querySelector('.astl-surface')).toBeNull();
  expect(await tiptapRequests()).toEqual([]);
});

it('with a slot="surface" child and the adapter set later, requests no TipTap module', async () => {
  const source = textarea();
  const editor = editorWith(source, null);
  await settled(editor);
  expect(editor.adapter).toBeNull();
  // Without an adapter yet, the kit waits (its buttons are disabled) and nothing is loaded.
  expect(root(kit(editor).menu).querySelector('button')?.disabled).toBe(true);
  editor.adapter = createTextareaAdapter(source);
  await settled(editor);
  source.focus();
  source.setSelectionRange(source.value.indexOf('.</p>'), source.value.indexOf('.</p>'));
  source.dispatchEvent(new Event('select'));
  await userEvent.click(root(await openMenu(editor)).querySelector('[data-tag="astl-gap"]') as HTMLElement);
  expect(source.value).toContain('A dog<astl-gap id="gap-1" answer=""></astl-gap>.');
  expect(editor.value).toBe(source.value);
  expect(await tiptapRequests()).toEqual([]);
});

it('with an adapter set before it connects, requests no TipTap module', async () => {
  const source = textarea();
  const editor = editorWith(null, createTextareaAdapter(source));
  editor.value = '<astl-doc lang="en"><p>Set by the host.</p></astl-doc>';
  await settled(editor);
  expect(source.value).toBe('<astl-doc lang="en"><p>Set by the host.</p></astl-doc>');
  expect(editor.querySelector('.astl-surface')).toBeNull();
  expect(await tiptapRequests()).toEqual([]);
});

it('without either, imports the built-in surface and TipTap (the control)', async () => {
  const editor = editorWith(null, null);
  await waitFor(() => editor.adapter !== null);
  const urls = await tiptapRequests();
  expect(urls.some((url) => url.includes('/editor-tiptap/src/surface.ts'))).toBe(true);
  expect(urls.some((url) => url.includes('@tiptap'))).toBe(true);
});
