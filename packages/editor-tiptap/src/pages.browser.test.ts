/**
 * Pages in the TipTap surface: a page break at the cursor (Ctrl+Enter, Cmd+Enter on macOS, or Insert, Page break),
 * joins from the keyboard (Backspace at the very start of a page, Delete at the very end of the page before) and from
 * the join button of every page but the first, a page deleted from its delete button, each said on the status line,
 * the adapter's `splitPage`, `addPage`, `mergePage` and `removePage`, each one undo step, and the buttons of the
 * heads a host lays out (`pageActions`), in `<astl-editor>` and in a TipTap editor of its own.
 */
import { createAuthoring } from '@astl/editor';
import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { page as screen, userEvent } from 'vitest/browser';
import { builtInEditors } from '../../components/src/editors.js';
import { conformanceEngine } from '../../components/src/testing/fixtures.js';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import { createTiptapAdapter } from './adapter.js';
import { defineEditor } from './define.js';
import type { AstlEditor } from './element.js';
import { astrolabeExtensions } from './nodes.js';
import { PAGE_ACTIONS } from './page-actions.js';
import {
  builtIns,
  caretAfter,
  caretBefore,
  kit,
  mountEditor,
  openMenu,
  settled,
  surface,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

/** The platform's shortcut: Cmd on macOS, Ctrl elsewhere. */
const mod = (key: string) => `{ControlOrMeta>}${key}{/ControlOrMeta}`;

const doc = (body: string) => `<astl-doc lang="pl">${body}</astl-doc>`;

/** Where the caret is: its page (from 1), the text of its block and how many characters of it come before it. */
function caret(editor: AstlEditor): { page: number; block: string; offset: number } {
  const selection = document.getSelection();
  const anchor = selection?.anchorNode ?? null;
  const element = anchor instanceof Element ? anchor : (anchor?.parentElement ?? null);
  const block = element?.closest('p, h2, h3, h4') ?? null;
  if (selection === null || anchor === null || block === null) return { page: 0, block: '', offset: -1 };
  const before = document.createRange();
  before.setStart(block, 0);
  before.setEnd(anchor, selection.anchorOffset);
  const pages = [...(surface(editor)?.querySelectorAll('.astl-page') ?? [])];
  return {
    page: pages.indexOf(block.closest('.astl-page') as Element) + 1,
    block: block.textContent ?? '',
    offset: before.toString().length,
  };
}

/** The status line's text, or null while it has nothing to say (out of sight, still a live region). */
async function status(editor: AstlEditor): Promise<string | null> {
  await settled(editor);
  const line = root(editor).querySelector<HTMLElement>('.status');
  return line === null || line.classList.contains('idle') ? null : text(line);
}

const labels = (editor: AstlEditor) =>
  [...editor.querySelectorAll<HTMLInputElement>('.astl-page-label')].map((input) => input.value);
const joinButtons = (editor: AstlEditor) =>
  [...editor.querySelectorAll<HTMLButtonElement>('.astl-page-join')].filter((b) => b.checkVisibility());
const deleteButtons = (editor: AstlEditor) =>
  [...editor.querySelectorAll<HTMLButtonElement>('.astl-page-delete')].filter((b) => b.checkVisibility());

const addTitleButtons = (editor: AstlEditor) =>
  [...editor.querySelectorAll<HTMLButtonElement>('.astl-page-add-title')].filter((b) => b.checkVisibility());
const checkButtons = (editor: AstlEditor) => [
  ...editor.querySelectorAll<HTMLButtonElement>('.astl-page-check'),
];
/** Which pages show their title field. */
const fields = (editor: AstlEditor) =>
  [...editor.querySelectorAll<HTMLElement>('.astl-page-field')].map((field) => field.checkVisibility());

/**
 * What the page heads show and name: each page's number, its "Add title" button (a page without a title) or the name a
 * screen reader gives its title field (the one control of that name), and its join button's name.
 */
const heads = (editor: AstlEditor, texts: { addTitle: string; titleOf: (page: number) => string }) =>
  [...editor.querySelectorAll('.astl-page-head')].map((head, i) => {
    const join = head.querySelector<HTMLButtonElement>('.astl-page-join');
    const add = head.querySelector<HTMLButtonElement>('.astl-page-add-title');
    const input = head.querySelector<HTMLInputElement>('.astl-page-label');
    const number = text(head.querySelector('.astl-page-number'));
    const name = texts.titleOf(i + 1);
    const named = screen.getByRole('textbox', { name, exact: true }).query();
    return [
      number,
      add?.checkVisibility() ? text(add) : null,
      named !== null && named === input ? name : null,
      join?.checkVisibility() ? text(join) : null,
    ];
  });

describe('a page break at the cursor', () => {
  it('turns a document without pages into two at the start of a paragraph, one undo step', async () => {
    const source = doc('<p>Jeden.</p><p>Dwa.</p><p>Trzy.</p>');
    const { editor } = await mountEditor({ value: source });
    await caretBefore(editor, 'Trzy.');
    await userEvent.keyboard(mod('{Enter}'));
    expect(editor.value).toBe(
      doc(
        '<astl-page id="page-1"><p>Jeden.</p><p>Dwa.</p></astl-page><astl-page id="page-2"><p>Trzy.</p></astl-page>',
      ),
    );
    expect(caret(editor)).toEqual({ page: 2, block: 'Trzy.', offset: 0 });
    // The new page has no title yet.
    expect(labels(editor)).toEqual(['', '']);
    await userEvent.keyboard(mod('z'));
    expect(editor.value).toBe(source);
  });

  it('splits a paragraph in the middle, keeping its formatting; the new page has a fresh id and the language', async () => {
    // A component already has the id page-1: pages and components share one namespace.
    const { editor } = await mountEditor({
      value: doc(
        '<astl-page id="p1" label="Rozgrzewka" lang="en" dir="ltr"><p>One <strong>two</strong> three</p>' +
          '<p>Ala <astl-gap id="page-1" answer="ma"></astl-gap> kota.</p></astl-page>',
      ),
    });
    await caretAfter(editor, 'tw');
    await userEvent.keyboard(mod('{Enter}'));
    expect(editor.value).toBe(
      doc(
        '<astl-page id="p1" label="Rozgrzewka" lang="en" dir="ltr"><p>One <strong>tw</strong></p></astl-page>' +
          '<astl-page id="page-2" lang="en" dir="ltr"><p><strong>o</strong> three</p>' +
          '<p>Ala <astl-gap id="page-1" answer="ma"></astl-gap> kota.</p></astl-page>',
      ),
    );
    expect(caret(editor)).toEqual({ page: 2, block: 'o three', offset: 0 });
    expect(labels(editor)).toEqual(['Rozgrzewka', '']);
  });

  it('at the end of the last paragraph adds an empty page with the cursor in it, a warning until it has content', async () => {
    const { editor } = await mountEditor({ value: doc('<astl-page id="p1"><p>Jeden.</p></astl-page>') });
    await caretAfter(editor, 'Jeden.');
    await userEvent.keyboard(mod('{Enter}'));
    expect(caret(editor)).toEqual({ page: 2, block: '', offset: 0 });
    const warned = () =>
      kit(editor).issues.issues?.some((issue) => issue.code === 'PAGE_EMPTY' && issue.at.page === 'page-1');
    await waitFor(warned);
    await userEvent.keyboard('Dwa.');
    expect(editor.value).toBe(
      doc('<astl-page id="p1"><p>Jeden.</p></astl-page><astl-page id="page-1"><p>Dwa.</p></astl-page>'),
    );
    await waitFor(
      () => kit(editor).issues.issues?.some((issue) => issue.code === 'NO_COMPONENTS') && !warned(),
    );
  });

  it('before the first paragraph leaves an empty one on the page', async () => {
    const { editor } = await mountEditor({ value: doc('<astl-page id="p1"><p>Jeden.</p></astl-page>') });
    await caretBefore(editor, 'Jeden.');
    await userEvent.keyboard(mod('{Enter}'));
    expect(editor.value).toBe(
      doc('<astl-page id="p1"><p></p></astl-page><astl-page id="page-1"><p>Jeden.</p></astl-page>'),
    );
    expect(caret(editor)).toEqual({ page: 2, block: 'Jeden.', offset: 0 });
  });

  it('in a component, breaks after it, which stays whole on its page', async () => {
    const choice =
      '<astl-choice id="q1"><astl-prompt>Pick one</astl-prompt><astl-option id="a" correct>Yes</astl-option>' +
      '<astl-option id="b">No</astl-option></astl-choice>';
    const { editor } = await mountEditor({
      value: doc(`<astl-page id="p1"><p>Intro</p>${choice}<p>After</p></astl-page>`),
    });
    const before = editor.adapter?.getElement('q1');
    await caretAfter(editor, 'Pick');
    await userEvent.keyboard(mod('{Enter}'));
    const { pages } = editor.authoring.outline(editor.value);
    expect(pages.map((p) => [p.id, p.components.map((c) => c.id)])).toEqual([
      ['p1', ['q1']],
      ['page-1', []],
    ]);
    expect(editor.adapter?.getElement('q1')).toBe(before);
    expect(caret(editor)).toEqual({ page: 2, block: 'After', offset: 0 });
  });

  it('leaves Shift+Enter a line break', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Jeden.</p>') });
    await caretAfter(editor, 'Jeden.');
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}Dwa.');
    expect(editor.value).toBe(doc('<p>Jeden.<br>Dwa.</p>'));
  });
});

describe('joining pages', () => {
  const twoPages = doc(
    '<astl-page id="p1" label="Rozgrzewka"><p>Jeden.</p></astl-page>' +
      '<astl-page id="p2" label="Dalej" lang="en"><p>Two.</p><p>Three.</p></astl-page>',
  );
  const joined = doc(
    '<astl-page id="p1" label="Rozgrzewka"><p>Jeden.</p><p>Two.</p><p>Three.</p></astl-page>',
  );

  it('Backspace at the very start of a page joins it to the page before, which keeps its id and title', async () => {
    const { editor } = await mountEditor({ value: twoPages });
    await caretBefore(editor, 'Two.');
    await userEvent.keyboard('{Backspace}');
    expect(editor.value).toBe(joined);
    expect(caret(editor)).toEqual({ page: 1, block: 'Two.', offset: 0 });
    expect(labels(editor)).toEqual(['Rozgrzewka']);
    await userEvent.keyboard(mod('z'));
    expect(editor.value).toBe(twoPages);
  });

  it('Delete at the very end of a page joins the next page to it, the cursor staying', async () => {
    const { editor } = await mountEditor({ value: twoPages });
    await caretAfter(editor, 'Jeden.');
    await userEvent.keyboard('{Delete}');
    expect(editor.value).toBe(joined);
    expect(caret(editor)).toEqual({ page: 1, block: 'Jeden.', offset: 6 });
  });

  it('leaves Backspace and Delete elsewhere as they were', async () => {
    const { editor } = await mountEditor({ value: twoPages });
    // At the start of the first page: nothing to join.
    await caretBefore(editor, 'Jeden.');
    await userEvent.keyboard('{Backspace}');
    expect(editor.value).toBe(twoPages);
    // At the end of the last page: nothing either.
    await caretAfter(editor, 'Three.');
    await userEvent.keyboard('{Delete}');
    expect(editor.value).toBe(twoPages);
    // Between two paragraphs of a page: they join, the pages stay.
    await caretBefore(editor, 'Three.');
    await userEvent.keyboard('{Backspace}');
    expect(editor.authoring.outline(editor.value).pages.map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(editor.value).toContain('<p>Two.Three.</p>');
  });
});

describe.each([
  {
    locale: 'en',
    number: (page: number, pages: number) => `Page ${page} of ${pages}`,
    join: (page: number) => `Join with page ${page - 1}`,
    addTitle: 'Add title',
    removeTitle: 'Remove title',
    placeholder: 'Page title',
    titleOf: (page: number) => `Title of page ${page}`,
    titleRemoved: (page: number) => `Removed the title of page ${page}`,
    remove: 'Delete page',
    deleted: (page: number) => `Deleted page ${page}`,
  },
  {
    locale: 'pl',
    number: (page: number, pages: number) => `Strona ${page} z ${pages}`,
    join: (page: number) => `Połącz ze stroną ${page - 1}`,
    addTitle: 'Dodaj tytuł',
    removeTitle: 'Usuń tytuł',
    placeholder: 'Tytuł strony',
    titleOf: (page: number) => `Tytuł strony ${page}`,
    titleRemoved: (page: number) => `Usunięto tytuł strony ${page}`,
    remove: 'Usuń stronę',
    deleted: (page: number) => `Usunięto stronę ${page}`,
  },
])('the page heads in $locale', (texts) => {
  const { locale, remove, deleted } = texts;
  /** The page's title field (the first page has a title, the others none) or its "Add title" button, and its join button. */
  const names = (page: number, pages: number) => [
    texts.number(page, pages),
    page === 1 ? null : texts.addTitle,
    page === 1 ? texts.titleOf(1) : null,
    page === 1 ? null : texts.join(page),
  ];
  /** The heads of `pages` pages, numbered. */
  const all = (pages: number) => Array.from({ length: pages }, (_, i) => names(i + 1, pages));
  const threePages = doc(
    '<astl-page id="p1" label="Rozgrzewka"><p>Jeden.</p></astl-page><astl-page id="p2"><p>Dwa.</p></astl-page>' +
      '<astl-page id="p3"><p>Trzy.</p></astl-page>',
  );

  it('number every page of all, show a title field only for a titled page and name every control: compact, axe', async () => {
    const { editor } = await mountEditor({ value: threePages, attributes: { locale }, width: 390 });
    // Every control has a name of its own: the title field by the page's number, the buttons by their text and it.
    expect(heads(editor, texts)).toEqual(all(3));
    expect(fields(editor)).toEqual([true, false, false]);
    expect(addTitleButtons(editor).map((b) => b.getAttribute('aria-labelledby')?.split(' ').length)).toEqual([
      2, 2,
    ]);
    for (const [i, button] of addTitleButtons(editor).entries()) {
      const name = `${texts.addTitle} ${texts.number(i + 2, 3)}`;
      expect(screen.getByRole('button', { name, exact: true }).query()).toBe(button);
      // A compact button: at least the 24px a target needs, no higher than the controls' 1.75rem.
      expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
      expect(button.getBoundingClientRect().height).toBeLessThanOrEqual(28.5);
    }
    const buttons = joinButtons(editor);
    expect(buttons.map((b) => b.closest('.astl-page'))).toEqual(
      [...editor.querySelectorAll('.astl-page')].slice(1),
    );
    for (const button of buttons) {
      expect(button.lang).toBe(locale);
      const box = button.getBoundingClientRect();
      expect(box.height).toBeGreaterThanOrEqual(24);
      expect(box.width).toBeGreaterThanOrEqual(24);
    }
    for (const number of editor.querySelectorAll<HTMLElement>('.astl-page-number, .astl-page-add-title'))
      expect(number.lang).toBe(locale);
    // A press on "Add title" shows the field, with its placeholder and no label of its own, and puts the cursor in it.
    await userEvent.click(addTitleButtons(editor)[0] as HTMLElement);
    const field = editor.querySelectorAll<HTMLInputElement>('.astl-page-label')[1] as HTMLInputElement;
    expect(document.activeElement).toBe(field);
    expect([field.placeholder, field.getAttribute('aria-label')]).toEqual([
      texts.placeholder,
      texts.titleOf(2),
    ]);
    expect(field.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    const editing = surface(editor) as HTMLElement;
    expect(editing.scrollWidth).toBeLessThanOrEqual(editing.clientWidth);
    await expectNoSeriousViolations(editor);
  });

  it('add a title on request: the field shows and takes the focus, and goes again when left empty, the document untouched', async () => {
    const { editor } = await mountEditor({ value: threePages, attributes: { locale } });
    const add = screen.getByRole('button', {
      name: `${texts.addTitle} ${texts.number(2, 3)}`,
      exact: true,
    });
    await userEvent.click(add);
    expect(fields(editor)).toEqual([true, true, false]);
    const input = editor.querySelectorAll<HTMLInputElement>('.astl-page-label')[1] as HTMLInputElement;
    expect(document.activeElement).toBe(input);
    expect(addTitleButtons(editor)).toHaveLength(1);
    // Empty, it stays while it has the focus, and is gone with it: no change to the document.
    await userEvent.keyboard('{Tab}');
    expect(fields(editor)).toEqual([true, false, false]);
    expect(addTitleButtons(editor)).toHaveLength(2);
    expect(editor.value).toBe(threePages);
    // A title typed in stays, with "Remove title" beside it.
    await userEvent.click(add);
    await userEvent.keyboard('Dalej');
    expect(editor.value).toContain('<astl-page id="p2" label="Dalej">');
    await userEvent.keyboard('{Tab}');
    expect(fields(editor)).toEqual([true, true, false]);
    expect(editor.querySelectorAll<HTMLElement>('.astl-page-remove-title')[1]?.checkVisibility()).toBe(true);
    // Clearing it removes the label from the document; the field stays while it has the focus.
    input.focus();
    await userEvent.fill(input, '');
    expect(editor.value).toBe(threePages);
    expect(fields(editor)).toEqual([true, true, false]);
    await userEvent.keyboard('{Tab}');
    expect(fields(editor)).toEqual([true, false, false]);
  });

  it('take a title typed in one go as one undo step, a second visit to the field as another', async () => {
    const { editor } = await mountEditor({ value: threePages, attributes: { locale } });
    const input = editor.querySelector('.astl-page-label') as HTMLInputElement;
    const type = async (text: string) => {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
      await userEvent.keyboard(text);
    };
    await type(' na start');
    await userEvent.click(editor.querySelector('.astl-page p') as HTMLElement);
    await type('!');
    expect(labels(editor)[0]).toBe('Rozgrzewka na start!');
    expect(editor.adapter?.undo?.()).toBe(true);
    expect(labels(editor)[0]).toBe('Rozgrzewka na start');
    expect(editor.adapter?.undo?.()).toBe(true);
    expect(labels(editor)[0]).toBe('Rozgrzewka');
    expect(editor.value).toBe(threePages);
  });

  it('go from the title to the text under it with Enter', async () => {
    const { editor } = await mountEditor({ value: threePages, attributes: { locale } });
    await userEvent.click(addTitleButtons(editor)[0] as HTMLElement);
    await userEvent.keyboard('Dalej{Enter}');
    expect(caret(editor)).toEqual({ page: 2, block: 'Dwa.', offset: 0 });
    await userEvent.keyboard('Raz, ');
    expect(editor.value).toBe(threePages.replace('id="p2"><p>', 'id="p2" label="Dalej"><p>Raz, '));
  });

  it('remove a title in one undo step: the field goes, the focus moves to "Add title", the notice line says it', async () => {
    const { editor } = await mountEditor({ value: threePages, attributes: { locale } });
    // A title typed just before is a step of its own: removing it undoes alone.
    await userEvent.click(addTitleButtons(editor)[0] as HTMLElement);
    await userEvent.keyboard('Dalej');
    await userEvent.click(
      screen.getByRole('button', { name: `${texts.removeTitle} ${texts.number(2, 3)}`, exact: true }),
    );
    expect(editor.value).toBe(threePages);
    expect(fields(editor)).toEqual([true, false, false]);
    expect(document.activeElement).toBe(addTitleButtons(editor)[0]);
    expect(await status(editor)).toBe(texts.titleRemoved(2));
    expect(editor.adapter?.undo?.()).toBe(true);
    expect(editor.value).toContain('<astl-page id="p2" label="Dalej">');
    expect(fields(editor)).toEqual([true, true, false]);
    // The first page's title: removed the same way.
    await userEvent.click(
      screen.getByRole('button', { name: `${texts.removeTitle} ${texts.number(1, 3)}`, exact: true }),
    );
    expect(editor.value).not.toContain('Rozgrzewka');
    expect(editor.value).toContain('<astl-page id="p1">');
    expect(document.activeElement).toBe(editor.querySelector('.astl-page-add-title'));
    expect(await status(editor)).toBe(texts.titleRemoved(1));
    expect(editor.adapter?.undo?.()).toBe(true);
    expect(editor.value).toContain('<astl-page id="p1" label="Rozgrzewka">');
  });

  it('joins its page to the one before from the keyboard; the cursor goes to the joined content', async () => {
    const { editor } = await mountEditor({ value: threePages, attributes: { locale } });
    // From the page's "Add title" button, Tab reaches "Check this page", its paper, then its join button.
    const addTitle = addTitleButtons(editor)[1] as HTMLElement;
    addTitle.focus();
    await userEvent.keyboard('{Tab}');
    expect(document.activeElement).toBe(addTitle.closest('.astl-page')?.querySelector('.astl-page-check'));
    await userEvent.keyboard('{Tab}');
    expect(document.activeElement).toBe(
      addTitle.closest('.astl-page')?.querySelector('.astl-page-paper select'),
    );
    await userEvent.keyboard('{Tab}');
    expect(document.activeElement).toBe(joinButtons(editor)[1]);
    await userEvent.keyboard('{Enter}');
    expect(editor.value).toBe(
      doc(
        '<astl-page id="p1" label="Rozgrzewka"><p>Jeden.</p></astl-page><astl-page id="p2"><p>Dwa.</p><p>Trzy.</p></astl-page>',
      ),
    );
    expect(document.activeElement).toBe(surface(editor));
    expect(caret(editor)).toEqual({ page: 2, block: 'Trzy.', offset: 0 });
    expect(heads(editor, texts)).toEqual(all(2));
    await userEvent.keyboard(mod('z'));
    expect(editor.value).toBe(threePages);
    expect(heads(editor, texts)).toEqual(all(3));
  });

  it('delete their page with its content from the keyboard, the cursor at the start of the page before', async () => {
    const { editor } = await mountEditor({ value: threePages, attributes: { locale }, width: 390 });
    // On every page while there are others, named by its text and the page's number: at least a 24px target.
    const buttons = deleteButtons(editor);
    expect(buttons.map((b) => b.closest('.astl-page'))).toEqual([...editor.querySelectorAll('.astl-page')]);
    for (const [i, button] of buttons.entries()) {
      const name = `${remove} ${names(i + 1, 3)[0]}`;
      expect(screen.getByRole('button', { name, exact: true }).query()).toBe(button);
      expect(button.lang).toBe(locale);
      const box = button.getBoundingClientRect();
      expect(box.height).toBeGreaterThanOrEqual(24);
      expect(box.width).toBeGreaterThanOrEqual(24);
    }
    // From the page's "Check this page", Tab reaches its paper, its join button, then its delete button.
    (checkButtons(editor)[1] as HTMLElement).focus();
    await userEvent.keyboard('{Tab}{Tab}{Tab}');
    expect(document.activeElement).toBe(buttons[1]);
    await userEvent.keyboard('{Enter}');
    expect(editor.value).toBe(
      doc(
        '<astl-page id="p1" label="Rozgrzewka"><p>Jeden.</p></astl-page><astl-page id="p3"><p>Trzy.</p></astl-page>',
      ),
    );
    expect(document.activeElement).toBe(surface(editor));
    expect(caret(editor)).toEqual({ page: 1, block: 'Jeden.', offset: 0 });
    expect(heads(editor, texts)).toEqual(all(2));
    expect(await status(editor)).toBe(deleted(2));
    await userEvent.keyboard(mod('z'));
    expect(editor.value).toBe(threePages);
    expect(heads(editor, texts)).toEqual(all(3));
  });

  it('delete the first page, the cursor at the start of the next one; the only page has no delete button', async () => {
    const { editor } = await mountEditor({
      value: doc('<astl-page id="p1"><p>Jeden.</p></astl-page><astl-page id="p2"><p>Dwa.</p></astl-page>'),
      attributes: { locale },
    });
    await userEvent.click(deleteButtons(editor)[0] as HTMLButtonElement);
    expect(editor.value).toBe(doc('<astl-page id="p2"><p>Dwa.</p></astl-page>'));
    expect(caret(editor)).toEqual({ page: 1, block: 'Dwa.', offset: 0 });
    expect(deleteButtons(editor)).toEqual([]);
    expect(await status(editor)).toBe(deleted(1));
  });

  it('keep their numbers when a browser extension styles the text and the pages are drawn again', async () => {
    const { editor } = await mountEditor({ value: threePages, attributes: { locale } });
    const first = editor.querySelector('.astl-page');
    for (const line of editor.querySelectorAll<HTMLElement>('.astl-page p')) line.style.color = 'red';
    await waitFor(() => editor.querySelector('.astl-page') !== first);
    expect(heads(editor, texts)).toEqual(all(3));
  });

  it('number the pages again after a page break before them', async () => {
    const { editor } = await mountEditor({ value: threePages, attributes: { locale } });
    await caretBefore(editor, 'Jeden.');
    await userEvent.keyboard(mod('{Enter}'));
    expect(heads(editor, texts)).toEqual(all(4));
    expect(labels(editor)).toEqual(['Rozgrzewka', '', '', '']);
  });
});

describe('the status line', () => {
  it('says which page a page break from "Elements" added, until the next edit', async () => {
    const { editor } = await mountEditor({
      value: doc('<p>Jeden.</p><p>Dwa.</p><p>Trzy.</p>'),
      attributes: { locale: 'pl' },
    });
    await caretBefore(editor, 'Trzy.');
    const button = root(await openMenu(editor)).querySelector<HTMLButtonElement>(
      '[data-content="page-break"]',
    );
    expect(text(button?.querySelector('.label') ?? null)).toBe('Podział strony');
    await userEvent.click(button as HTMLButtonElement);
    expect(editor.authoring.outline(editor.value).pages.map((p) => p.id)).toEqual(['page-1', 'page-2']);
    // As after any other insert, the menu closes and the editor has the focus back.
    expect(deepActiveElement()).toBe(surface(editor));
    expect(await status(editor)).toBe('Dodano stronę 2');
    expect(root(editor).querySelector('.status')?.getAttribute('role')).toBe('status');
    // The cursor waits at the start of the new page (ProseMirror puts the caret back a moment after the focus): the
    // author types there.
    await new Promise((resolve) => setTimeout(resolve, 50));
    await userEvent.keyboard('Nowa. ');
    expect(editor.value).toContain('<astl-page id="page-2"><p>Nowa. Trzy.</p></astl-page>');
    expect(await status(editor)).toBeNull();
  });

  it('says which pages were joined, in English too', async () => {
    const { editor } = await mountEditor({
      value: doc('<astl-page id="p1"><p>One.</p></astl-page><astl-page id="p2"><p>Two.</p></astl-page>'),
      attributes: { locale: 'en' },
    });
    await caretBefore(editor, 'Two.');
    await userEvent.keyboard('{Backspace}');
    expect(await status(editor)).toBe('Page 2 joined with page 1');
    await userEvent.keyboard(mod('{Enter}'));
    expect(await status(editor)).toBe('Page 2 added');
  });
});

it('puts the word bank of a gap for a word inserted on an early page on that page', async () => {
  const { editor } = await mountEditor({
    value: doc('<astl-page id="p1"><p>Kot  mysz.</p></astl-page><astl-page id="p2"><p>Pies.</p></astl-page>'),
  });
  await caretAfter(editor, 'Kot ');
  await userEvent.click(root(await openMenu(editor)).querySelector('[data-tag="astl-drop"]') as HTMLElement);
  const { pages } = editor.authoring.outline(editor.value);
  expect(pages.map((p) => [p.id, p.components.map((c) => c.id)])).toEqual([
    ['p1', ['drop-1', 'bank-1']],
    ['p2', []],
  ]);
  expect(editor.authoring.engine.validate(editor.value).issues).toEqual([]);
  expect(editor.adapter?.getSelection()).toEqual({ id: 'drop-1', tag: 'astl-drop' });
});

describe('the adapter', () => {
  it('sets and clears check on a page or on every page, one undo step each; a document without pages becomes a page with it', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Jeden.</p>') });
    const adapter = editor.adapter;
    if (adapter?.setPageCheck === undefined || adapter.addPage === undefined)
      throw new Error('no page methods');
    const values = [editor.value];
    expect(adapter.setPageCheck(false)).toBe(false);
    expect(adapter.setPageCheck(true, 'page-1')).toBe(false);
    expect(adapter.setPageCheck(true)).toBe(true);
    values.push(editor.value);
    expect(editor.value).toBe(doc('<astl-page id="page-1" check=""><p>Jeden.</p></astl-page>'));
    // So already: nothing changes.
    expect(adapter.setPageCheck(true)).toBe(false);
    adapter.addPage('page-1');
    values.push(editor.value);
    expect(adapter.setPageCheck(true, 'page-2')).toBe(true);
    values.push(editor.value);
    expect(editor.authoring.outline(editor.value).pages.map((p) => p.check)).toEqual([true, true]);
    expect(adapter.setPageCheck(false)).toBe(true);
    values.push(editor.value);
    expect(editor.authoring.outline(editor.value).pages.map((p) => [p.id, p.check])).toEqual([
      ['page-1', false],
      ['page-2', false],
    ]);
    // The same as the source op.
    expect(editor.authoring.setPageCheck(values.at(-2) ?? '', false)).toBe(editor.value);
    (surface(editor) as HTMLElement).focus();
    values.pop();
    for (const value of values.reverse()) {
      await userEvent.keyboard(mod('z'));
      expect(editor.value).toBe(value);
    }
  });

  it('splits, adds and joins pages: ids, refusals, one undo step each', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Jeden.</p>') });
    const adapter = editor.adapter;
    if (
      adapter?.addPage === undefined ||
      adapter.mergePage === undefined ||
      adapter.splitPage === undefined
    ) {
      throw new Error('no page methods');
    }
    const values = [editor.value];
    // A document without pages becomes its first page, in the same step.
    expect(adapter.addPage()).toBe('page-2');
    values.push(editor.value);
    expect(editor.value).toBe(
      doc('<astl-page id="page-1"><p>Jeden.</p></astl-page><astl-page id="page-2"><p></p></astl-page>'),
    );
    expect(adapter.addPage('page-1')).toBe('page-3');
    values.push(editor.value);
    expect(editor.authoring.outline(editor.value).pages.map((p) => p.id)).toEqual([
      'page-1',
      'page-3',
      'page-2',
    ]);
    // The first page, an unknown id: nothing changes.
    expect(adapter.mergePage('page-1')).toBe(false);
    expect(adapter.mergePage('nope')).toBe(false);
    expect(editor.value).toBe(values.at(-1));
    expect(adapter.mergePage('page-2')).toBe(true);
    values.push(editor.value);
    expect(editor.authoring.outline(editor.value).pages.map((p) => p.id)).toEqual(['page-1', 'page-3']);
    // At the start of a page's first paragraph: the page keeps an empty one, and the freed id is fresh again.
    adapter.select('page-1');
    expect(adapter.splitPage()).toBe('page-2');
    expect(editor.value).toBe(
      doc(
        '<astl-page id="page-1"><p></p></astl-page><astl-page id="page-2"><p>Jeden.</p></astl-page>' +
          '<astl-page id="page-3"><p></p><p></p></astl-page>',
      ),
    );
    // One undo step each, back to the start.
    (surface(editor) as HTMLElement).focus();
    for (const value of values.reverse()) {
      await userEvent.keyboard(mod('z'));
      expect(editor.value).toBe(value);
    }
  });

  it('deletes a page and everything on it: refusals, one undo step, the cursor at the start of the page before', async () => {
    const source = doc(
      '<astl-page id="p1"><p>Jeden.</p></astl-page>' +
        '<astl-page id="p2"><p>Dwa <astl-gap id="g1" answer="kot"></astl-gap>.</p><p>Trzy.</p></astl-page>',
    );
    const { editor } = await mountEditor({ value: source });
    const adapter = editor.adapter;
    if (adapter?.removePage === undefined) throw new Error('no removePage');
    // An id that is not a page's (a component's either): nothing changes.
    expect(adapter.removePage('nope')).toBe(false);
    expect(adapter.removePage('g1')).toBe(false);
    expect(editor.value).toBe(source);
    expect(adapter.removePage('p2')).toBe(true);
    expect(editor.value).toBe(doc('<astl-page id="p1"><p>Jeden.</p></astl-page>'));
    // The only page stays.
    expect(adapter.removePage('p1')).toBe(false);
    (surface(editor) as HTMLElement).focus();
    await userEvent.keyboard(mod('z'));
    expect(editor.value).toBe(source);
    expect(adapter.removePage('p2')).toBe(true);
    (surface(editor) as HTMLElement).focus();
    await new Promise((resolve) => setTimeout(resolve, 50));
    await userEvent.keyboard('X');
    expect(editor.value).toBe(doc('<astl-page id="p1"><p>XJeden.</p></astl-page>'));
  });
});

describe("a page's paper", () => {
  const TWO = doc(
    '<astl-page id="p1"><p>Jeden.</p></astl-page><astl-page id="p2" paper="dots"><p>Dwa.</p></astl-page>',
  );
  const lists = (editor: AstlEditor) => [
    ...editor.querySelectorAll<HTMLSelectElement>('.astl-page-paper select'),
  ];

  it("is a list in its head, named by its word and the page's number: its own paper, or its document's", async () => {
    const { editor } = await mountEditor({ value: TWO, attributes: { locale: 'pl' }, width: 390 });
    const [first, second] = lists(editor);
    expect([...(first as HTMLSelectElement).options].map((o) => [o.value, text(o)])).toEqual([
      ['', 'Jak w całym ćwiczeniu'],
      ['plain', 'Gładki'],
      ['lines', 'Linie'],
      ['squares', 'Kratka'],
      ['dots', 'Kropki'],
    ]);
    expect([first?.value, second?.value]).toEqual(['', 'dots']);
    const named = screen.getByRole('combobox', { name: 'Papier Strona 2 z 2', exact: true }).query();
    expect(named).toBe(second);
    for (const list of lists(editor)) expect(list.getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
    const editing = surface(editor) as HTMLElement;
    expect(editing.scrollWidth).toBeLessThanOrEqual(editing.clientWidth);
    await expectNoSeriousViolations(editor);
  });

  it("writes the paper on its page in one undo step, takes it away for the document's, and says so", async () => {
    const { editor } = await mountEditor({ value: TWO, attributes: { locale: 'pl' } });
    const before = editor.value;
    await userEvent.selectOptions(lists(editor)[0] as HTMLSelectElement, 'squares');
    await settled(editor);
    expect(editor.value).toBe(before.replace('<astl-page id="p1">', '<astl-page id="p1" paper="squares">'));
    expect(await status(editor)).toBe('Papier strony 1: kratka');
    await userEvent.selectOptions(lists(editor)[1] as HTMLSelectElement, '');
    await settled(editor);
    expect(editor.value).toContain('<astl-page id="p2"><p>Dwa.</p></astl-page>');
    expect(await status(editor)).toBe('Papier strony 2: jak w całym ćwiczeniu');
    editor.adapter?.undo?.();
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
    expect(lists(editor).map((list) => list.value)).toEqual(['', 'dots']);
  });

  it("is the adapter's setPagePaper too: refusals, one undo step", async () => {
    const { editor } = await mountEditor({ value: TWO });
    const adapter = editor.adapter;
    expect(adapter?.setPagePaper?.('dots', 'p2')).toBe(false);
    expect(adapter?.setPagePaper?.('lines', 'nope')).toBe(false);
    expect(adapter?.setPagePaper?.('lines', 'p1')).toBe(true);
    expect(editor.value).toContain('<astl-page id="p1" paper="lines">');
    expect(adapter?.setPagePaper?.(null, 'p2')).toBe(true);
    expect(editor.value).toContain('<astl-page id="p2"><p>');
    adapter?.undo?.();
    expect(editor.value).toContain('<astl-page id="p2" paper="dots">');
  });
});

describe("a host's page heads", () => {
  const THREE = doc(
    '<astl-page id="p1" label="Zwierzęta"><p>Jeden.</p></astl-page>' +
      '<astl-page id="p2"><p>Dwa.</p></astl-page><astl-page id="p3"><p>Trzy.</p></astl-page>',
  );
  /** The controls each page's head draws, as their `data-action`. */
  const actions = (root: ParentNode) =>
    [...root.querySelectorAll('.astl-page-head')].map((head) =>
      [...head.querySelectorAll<HTMLButtonElement | HTMLSelectElement>('button, select')]
        .filter((b) => !b.hidden)
        .map((b) => b.dataset.action),
    );

  it('draw every control by default, each with its data-action, in the order of PAGE_ACTIONS', async () => {
    expect(PAGE_ACTIONS).toEqual(['add-title', 'check', 'paper', 'join', 'delete']);
    const { editor } = await mountEditor({ value: THREE });
    expect(actions(editor)).toEqual([
      ['check', 'paper', 'delete', 'remove-title'],
      ['add-title', 'check', 'paper', 'join', 'delete'],
      ['add-title', 'check', 'paper', 'join', 'delete'],
    ]);
  });

  it('draw only what the host lists, in its order, and redraw at once when it changes: the same surface, its history kept', async () => {
    const { editor } = await mountEditor({
      value: THREE,
      attributes: { 'page-actions': 'delete nope check' },
    });
    expect(actions(editor)).toEqual([
      ['delete', 'check'],
      ['delete', 'check'],
      ['delete', 'check'],
    ]);
    // Not drawn at all: neither "Add title" nor "Join", nor "Remove title" beside a title, which stays in its field.
    expect(editor.querySelector('.astl-page-add-title, .astl-page-join, .astl-page-remove-title')).toBeNull();
    expect(labels(editor)[0]).toBe('Zwierzęta');
    await caretAfter(editor, 'Dwa');
    await userEvent.keyboard('!');
    const editing = surface(editor);
    editor.pageActions = ['join'];
    await settled(editor);
    expect(actions(editor)).toEqual([[], ['join'], ['join']]);
    expect(surface(editor)).toBe(editing);
    (surface(editor) as HTMLElement).focus();
    await userEvent.keyboard(mod('z'));
    expect(editor.value).toBe(THREE);
    // Empty: no buttons; null: the registered list, every one.
    editor.pageActions = [];
    await settled(editor);
    expect(actions(editor)).toEqual([[], [], []]);
    await expectNoSeriousViolations(editor);
    editor.removeAttribute('page-actions');
    editor.pageActions = null;
    await settled(editor);
    expect(actions(editor)[1]).toEqual(['add-title', 'check', 'paper', 'join', 'delete']);
  });

  it("leave the adapter's page methods to the host's own controls", async () => {
    const { editor } = await mountEditor({ value: THREE, attributes: { 'page-actions': '' } });
    const adapter = editor.adapter;
    expect(actions(editor)).toEqual([[], [], []]);
    expect(adapter?.setPageCheck?.(true, 'p2')).toBe(true);
    expect(adapter?.mergePage?.('p3')).toBe(true);
    expect(adapter?.addPage?.('p1')).toBe('page-1');
    expect(adapter?.removePage?.('page-1')).toBe(true);
    expect(editor.value).toBe(
      doc(
        '<astl-page id="p1" label="Zwierzęta"><p>Jeden.</p></astl-page><astl-page id="p2" check=""><p>Dwa.</p><p>Trzy.</p></astl-page>',
      ),
    );
  });

  it("take defineEditor's list, which the element's overrides and a later call replaces", async () => {
    try {
      defineEditor({ ...builtIns, pageActions: ['check'] });
      const { editor } = await mountEditor({ value: THREE });
      expect(actions(editor)[1]).toEqual(['check']);
      editor.pageActions = ['add-title'];
      await settled(editor);
      expect(actions(editor)[1]).toEqual(['add-title']);
      editor.pageActions = null;
      defineEditor({ ...builtIns, pageActions: ['delete'] });
      await settled(editor);
      expect(actions(editor)[1]).toEqual(['delete']);
    } finally {
      defineEditor({ ...builtIns, pageActions: PAGE_ACTIONS });
    }
  });

  it("are astrolabeExtensions' option in a TipTap editor of the host's own", () => {
    const engine = conformanceEngine();
    const authoring = createAuthoring({ engine, descriptors: builtInEditors, locale: 'en' });
    const element = document.body.appendChild(document.createElement('div'));
    const editor = new Editor({
      element,
      injectCSS: false,
      extensions: astrolabeExtensions(authoring, engine.manifests, { pageActions: ['join', 'check'] }),
    });
    try {
      createTiptapAdapter(editor, engine.manifests).setSource(THREE);
      expect(actions(element)).toEqual([['check'], ['join', 'check'], ['join', 'check']]);
    } finally {
      editor.destroy();
    }
  });
});
