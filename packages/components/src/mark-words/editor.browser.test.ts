/**
 * Authoring a passage in `<astl-editor>` (TipTap): the "Mark word" button marks the selected words (correct by
 * default) and unmarks them, the inspector lists the marked words with their counts and changes them, the preview
 * plays the result, and deleting the selected passage keeps its text. Colours to mark in are named in the text and
 * chosen for each word in the inspector; a letter in a word is marked as a word is. The brief's Gherkin scenario is
 * marked.
 */
import type { AstlPlayer } from '@astl/player';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../../editor/src/testing/kit.js';
import type { AstlEditor } from '../../../editor-tiptap/src/element.js';
import {
  kit,
  mountEditor,
  selectNode,
  selectText,
  settled,
  surface,
} from '../../../editor-tiptap/src/testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

/** The toolbar's command on the selection (`EditorDescriptor.wrap`). */
const button = (editor: AstlEditor) =>
  root(kit(editor).toolbar).querySelector<HTMLButtonElement>('button[data-id^="wrap-"]');

/** The elements of the author's text that `selector` finds. */
const inText = (editor: AstlEditor, selector: string): HTMLElement[] => [
  ...(surface(editor)?.querySelectorAll<HTMLElement>(selector) ?? []),
];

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
    selectText(editor, 'kot', 'pies');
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

    selectText(editor, 'kot');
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
    selectText(editor, 'fox', 'and');
    await userEvent.click(button(editor) as HTMLButtonElement);
    await settled(editor);
    selectText(editor, 'hen');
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
    selectNode(editor, 'astl-mark-words');
    await userEvent.keyboard('{Delete}');
    expect(editor.value).toBe('<astl-doc lang="en"><p>A fox.</p></astl-doc>');
  });
});

describe('colours to mark in', () => {
  const SOURCE =
    '<astl-doc lang="pl"><astl-mark-words id="m1"><astl-prompt>Zaznacz wyrazy.</astl-prompt>' +
    '<p>Mały <astl-mark-word id="a" correct>kot</astl-mark-word> <astl-mark-word id="b">śpi</astl-mark-word>.</p></astl-mark-words></astl-doc>';

  it('are added in the inspector, named in the text and given to each word; the preview offers them', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: SOURCE });
    selectText(editor, 'Mały');
    await settled(editor);
    const { inspector, preview } = kit(editor);
    const form = root(inspector);
    await waitFor(() => form.querySelector('fieldset[data-tag="astl-mark-category"]') !== null);
    const add = () =>
      form.querySelector('fieldset[data-tag="astl-mark-category"] [data-add]') as HTMLButtonElement;
    await userEvent.click(add());
    await settled(editor);
    await userEvent.click(add());
    await settled(editor);
    // Their names are typed in the text, beside their dots.
    const names = () => inText(editor, '.astl-child[data-astl-palette]');
    expect(names()).toHaveLength(2);
    await userEvent.click(names()[0] as HTMLElement);
    await userEvent.keyboard('rzeczowniki');
    await userEvent.click(names()[1] as HTMLElement);
    await userEvent.keyboard('czasowniki');
    await settled(editor);
    // The words right so far are in the first; the other one gets its own.
    const selects = () => [
      ...form.querySelectorAll<HTMLSelectElement>('fieldset[data-tag="astl-mark-word"] select'),
    ];
    expect(selects().map((select) => select.selectedOptions[0]?.text)).toEqual(['rzeczowniki', 'żaden']);
    await userEvent.selectOptions(selects()[1] as HTMLSelectElement, 'czasowniki');
    await settled(editor);
    expect(body(editor)).toBe(
      '<astl-mark-words id="m1"><astl-prompt>Zaznacz wyrazy.</astl-prompt>' +
        '<astl-mark-category id="mark-category-1">rzeczowniki</astl-mark-category><astl-mark-category id="mark-category-2">czasowniki</astl-mark-category>' +
        '<p>Mały <astl-mark-word id="a" category="mark-category-1">kot</astl-mark-word> <astl-mark-word id="b" category="mark-category-2">śpi</astl-mark-word>.</p></astl-mark-words>',
    );
    // The same colour at the name, under its word and at the row of the inspector's table.
    const drawn = (el: Element, pseudo?: string) => getComputedStyle(el, pseudo);
    const words = inText(editor, '.astl-mark [data-astl-palette]');
    const lines = words.map((word) => drawn(word).borderBlockEndColor);
    expect(new Set(lines).size).toBe(2);
    const dots = inText(editor, '.astl-child[data-astl-palette]');
    expect(dots.map((dot) => drawn(dot, '::before').backgroundColor)).toEqual(lines);
    expect([...form.querySelectorAll('.slot')].map((dot) => drawn(dot).backgroundColor)).toEqual(lines);
    // The line of a right word gives way to the colour's.
    expect(words.map((word) => drawn(word.closest('.astl-mark') as Element).borderBlockEndWidth)).toEqual([
      '0px',
      '0px',
    ]);
    await userEvent.click(root(preview).querySelector('button') as HTMLElement);
    await waitFor(() => preview.state === 'ready');
    const player = root(preview.player as AstlPlayer).querySelector('astl-mark-words') as HTMLElement;
    expect([
      ...(player.shadowRoot?.querySelectorAll('[role="radio"], input[type="radio"]') ?? []),
    ]).toHaveLength(2);
  });

  it('go with their words in one undo step', async () => {
    const { editor } = await mountEditor({ attributes: { locale: 'pl' }, value: SOURCE });
    const before = body(editor);
    selectText(editor, 'Mały');
    await settled(editor);
    const form = root(kit(editor).inspector);
    await waitFor(() => form.querySelector('fieldset[data-tag="astl-mark-category"]') !== null);
    await userEvent.click(
      form.querySelector('fieldset[data-tag="astl-mark-category"] [data-add]') as HTMLButtonElement,
    );
    await settled(editor);
    expect(body(editor)).toContain('<astl-mark-word id="a" category="mark-category-1">');
    await userEvent.click(inText(editor, 'p')[0] as HTMLElement);
    await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');
    await settled(editor);
    expect(body(editor)).toBe(before);
  });
});

it('marks a letter in a word, and lists it with its word', async () => {
  const { editor } = await mountEditor({
    attributes: { locale: 'pl' },
    value: '<astl-doc lang="pl"><p>kot i mysz</p></astl-doc>',
  });
  for (const letter of ['o', 'y']) {
    selectText(editor, letter);
    await userEvent.click(button(editor) as HTMLButtonElement);
    await settled(editor);
  }
  expect(body(editor)).toBe(
    '<astl-mark-words id="mark-words-1"><p>k<astl-mark-word id="mark-word-1" correct>o</astl-mark-word>t i m<astl-mark-word id="mark-word-2" correct>y</astl-mark-word>sz</p></astl-mark-words>',
  );
  const form = root(kit(editor).inspector);
  await waitFor(() => form.querySelectorAll('fieldset[data-tag="astl-mark-word"] label').length === 2);
  expect([...form.querySelectorAll('fieldset[data-tag="astl-mark-word"] label')].map(text)).toEqual([
    'o (kot)',
    'y (mysz)',
  ]);
});
