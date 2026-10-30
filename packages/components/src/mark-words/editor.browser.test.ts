/**
 * Authoring a passage in `<astl-editor>` (TipTap): the "Mark word" button marks the selected words (correct by
 * default) and unmarks them, the inspector lists the marked words with their counts and changes them, the preview
 * plays the result, and deleting the selected passage keeps its text. The brief's Gherkin scenario is marked.
 */
import type { AstlPlayer } from '@astrolabe/player';
import type { Editor } from '@tiptap/core';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../../editor/src/testing/kit.js';
import type { AstlEditor } from '../../../editor-tiptap/src/element.js';
import { kit, mountEditor, settled, surface } from '../../../editor-tiptap/src/testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

/** The TipTap editor behind the surface (TipTap keeps it on its editing element). */
const tiptap = (editor: AstlEditor) => (surface(editor) as HTMLElement & { editor: Editor }).editor;
const button = (editor: AstlEditor) => root(editor).querySelector<HTMLButtonElement>('.tools button');

/** Selects the text from the start of `from` to the end of `to`. */
function select(editor: AstlEditor, from: string, to: string = from): void {
  const view = tiptap(editor);
  const at = (needle: string, end: boolean) => {
    let pos = -1;
    view.state.doc.descendants((node, offset) => {
      const index = node.isText ? (node.text ?? '').indexOf(needle) : -1;
      if (pos === -1 && index !== -1) pos = offset + index + (end ? needle.length : 0);
      return pos === -1;
    });
    return pos;
  };
  const { state } = view;
  view.view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, at(from, false), at(to, true))));
}

const body = (editor: AstlEditor) =>
  editor.value.replace(/^<astl-doc lang="pl">|<\/astl-doc>$/g, '').replace(/ correct=""/g, ' correct');

describe('marking words', () => {
  // Gherkin "[author] mark words from the text" (the editor level: <astl-editor> with its TipTap surface).
  it('marks the selected words, correct by default, and unmarks a word on a second press', async () => {
    const { editor } = await mountEditor({
      attributes: { locale: 'pl' },
      value: '<astl-doc lang="pl"><p>Na podwórku śpią kot, pies i kura.</p></astl-doc>',
    });
    expect(text(button(editor))).toBe('Oznacz wyraz');
    select(editor, 'kot', 'pies');
    await userEvent.click(button(editor) as HTMLButtonElement);
    await settled(editor);
    expect(body(editor)).toBe(
      '<astl-mark-words id="mark-words-1"><p>Na podwórku śpią <astl-mark-word id="mark-word-1" correct>kot</astl-mark-word>, ' +
        '<astl-mark-word id="mark-word-2" correct>pies</astl-mark-word> i kura.</p></astl-mark-words>',
    );
    // The surface keeps the focus, and the inspector shows the passage with both words correct.
    expect(document.activeElement).toBe(surface(editor));
    const { inspector } = kit(editor);
    await waitFor(() => text(root(inspector).querySelector('h2')).startsWith('Zaznacz wyrazy'));
    const words = root(inspector).querySelector('fieldset[data-tag="astl-mark-word"]') as HTMLElement;
    expect(text(words.querySelector('legend'))).toBe('Poprawne wyrazy: 2 z 2');
    expect([...words.querySelectorAll('label')].map(text)).toEqual(['kot', 'pies']);

    select(editor, 'kot');
    await userEvent.click(button(editor) as HTMLButtonElement);
    await settled(editor);
    expect(body(editor)).toBe(
      '<astl-mark-words id="mark-words-1"><p>Na podwórku śpią kot, <astl-mark-word id="mark-word-2" correct>pies</astl-mark-word> i kura.</p></astl-mark-words>',
    );
  });

  it('turns a word into a distractor in the inspector, and previews the passage', async () => {
    const { editor } = await mountEditor({
      attributes: { locale: 'en' },
      value: '<astl-doc lang="en"><p>The fox and the hen.</p></astl-doc>',
    });
    select(editor, 'fox', 'and');
    await userEvent.click(button(editor) as HTMLButtonElement);
    await settled(editor);
    select(editor, 'hen');
    await userEvent.click(button(editor) as HTMLButtonElement);
    await settled(editor);
    const { inspector, preview } = kit(editor);
    await waitFor(() => root(inspector).querySelector('fieldset[data-tag="astl-mark-word"]') !== null);
    const boxes = () => [
      ...root(inspector).querySelectorAll<HTMLInputElement>('fieldset[data-tag="astl-mark-word"] input'),
    ];
    expect(boxes().map((b) => b.checked)).toEqual([true, true, true]);
    await userEvent.click(boxes()[1] as HTMLInputElement);
    await waitFor(() => editor.value.includes('<astl-mark-word id="mark-word-2">and</astl-mark-word>'));
    expect(text(root(inspector).querySelector('fieldset[data-tag="astl-mark-word"] legend'))).toBe(
      'Correct words: 2 of 3',
    );
    await userEvent.click(root(preview).querySelector('button') as HTMLElement);
    await waitFor(() => preview.state === 'ready');
    const player = preview.player as AstlPlayer;
    const passage = root(player).querySelector('astl-mark-words') as HTMLElement;
    expect([...(passage.shadowRoot?.querySelectorAll('[part~="word"]') ?? [])].map(text)).toEqual([
      'fox',
      'and',
      'hen',
    ]);
  });

  it('removes a selected passage on Delete, keeping its text without the marks', async () => {
    const { editor } = await mountEditor({
      attributes: { locale: 'en' },
      value:
        '<astl-doc lang="en"><astl-mark-words id="m1"><p>A <astl-mark-word id="w1" correct>fox</astl-mark-word>.</p></astl-mark-words></astl-doc>',
    });
    const view = tiptap(editor);
    view.view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 0)));
    view.view.focus();
    await userEvent.keyboard('{Delete}');
    expect(editor.value).toBe('<astl-doc lang="en"><p>A fox.</p></astl-doc>');
  });
});
