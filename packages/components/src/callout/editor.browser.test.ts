/**
 * Authoring a callout in `<astl-editor>` (TipTap): inserted from the Components group with a tip to rewrite, its
 * text edited in place, its kind changed in the inspector, previewed as a note, and removed with Delete while its
 * text stays.
 */
import type { AstlPlayer } from '@astrolabe/player';
import type { Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../../editor/src/testing/kit.js';
import type { AstlEditor } from '../../../editor-tiptap/src/element.js';
import { kit, mountEditor, settled, surface } from '../../../editor-tiptap/src/testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const tiptap = (editor: AstlEditor) => (surface(editor) as HTMLElement & { editor: Editor }).editor;

it('inserts a tip, edits its text and kind, previews it as a note, and removes it keeping the text', async () => {
  const { editor } = await mountEditor({
    attributes: { locale: 'pl' },
    value: '<astl-doc lang="pl"><p>Zadanie.</p></astl-doc>',
  });
  const { menu, inspector, preview } = kit(editor);
  await userEvent.click(surface(editor)?.querySelector('p') as HTMLElement);
  const item = root(menu).querySelector('[data-tag="astl-callout"]:not([data-template])') as HTMLElement;
  expect(text(item.closest('[role="group"]')?.querySelector('h3'))).toBe('Elementy');
  await userEvent.click(item);
  await settled(editor);
  expect(editor.value).toBe(
    '<astl-doc lang="pl"><p>Zadanie.</p><astl-callout id="callout-1" kind="tip"><p>Tu wpisz wskazówkę dla uczniów.</p></astl-callout></astl-doc>',
  );
  // The text is edited in place, in the block.
  const tip = [...(surface(editor)?.querySelectorAll('p') ?? [])].find((p) => text(p).startsWith('Tu wpisz'));
  await userEvent.tripleClick(tip as HTMLElement);
  await userEvent.keyboard('Najpierw przeczytaj całe zdanie.');
  await waitFor(() => editor.value.includes('<p>Najpierw przeczytaj całe zdanie.</p></astl-callout>'));
  // The kind in the inspector.
  await waitFor(() => text(root(inspector).querySelector('h2')).startsWith('Ramka'));
  const kind = root(inspector).querySelector<HTMLSelectElement>('[data-name="kind"]') as HTMLSelectElement;
  expect([...kind.options].map((o) => o.text)).toEqual(['Wskazówka', 'Informacja', 'Uwaga']);
  await userEvent.selectOptions(kind, 'warning');
  await waitFor(() => editor.value.includes('<astl-callout id="callout-1" kind="warning">'));
  // The preview shows it as a note named by its kind.
  await userEvent.click(root(preview).querySelector('button') as HTMLElement);
  await waitFor(() => preview.state === 'ready');
  const player = preview.player as AstlPlayer;
  const callout = root(player).querySelector('astl-callout') as HTMLElement;
  const note = callout.shadowRoot?.querySelector('[role="note"]');
  expect(text(callout.shadowRoot?.getElementById(note?.getAttribute('aria-labelledby') ?? ''))).toBe('Uwaga');
  // Delete on the selected block removes the box and keeps its text.
  await settled(editor);
  const view = tiptap(editor);
  let at = -1;
  view.state.doc.descendants((node, pos) => {
    if (node.type.name === 'astlCallout') at = pos;
    return at === -1;
  });
  view.view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, at)));
  view.view.focus();
  await userEvent.keyboard('{Delete}');
  expect(editor.value).toBe(
    '<astl-doc lang="pl"><p>Zadanie.</p><p>Najpierw przeczytaj całe zdanie.</p></astl-doc>',
  );
});
