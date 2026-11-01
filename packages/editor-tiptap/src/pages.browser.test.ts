/**
 * Pages in the TipTap surface: a page break at the cursor (Ctrl+Enter, Cmd+Enter on macOS, or Insert, Page break),
 * joins from the keyboard (Backspace at the very start of a page, Delete at the very end of the page before) and from
 * the join button of every page but the first, a page deleted from its delete button, each said on the status line,
 * and the adapter's `splitPage`, `addPage`, `mergePage` and `removePage`, each one undo step.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { page as screen, userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import { caretAfter, caretBefore, kit, mountEditor, openMenu, settled, surface } from './testing/editor.js';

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

/**
 * What the page heads show and name: each page's number, its title field's label and the name a screen reader gives the
 * field (the one control of that name), and its join button's name.
 */
const heads = (editor: AstlEditor) =>
  [...editor.querySelectorAll('.astl-page-head')].map((head) => {
    const join = head.querySelector<HTMLButtonElement>('.astl-page-join');
    const [number, title] = [
      text(head.querySelector('.astl-page-number')),
      text(head.querySelector('.astl-page-title')),
    ];
    const name = `${title} ${number}`;
    const named = screen.getByRole('textbox', { name, exact: true }).query();
    return [
      number,
      title,
      named !== null && named === head.querySelector('.astl-page-label') ? name : null,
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
    names: (page: number, pages: number) => [
      `Page ${page} of ${pages}`,
      'Page title',
      `Page title Page ${page} of ${pages}`,
      page === 1 ? null : `Join with page ${page - 1}`,
    ],
    remove: 'Delete page',
    deleted: (page: number) => `Deleted page ${page}`,
  },
  {
    locale: 'pl',
    names: (page: number, pages: number) => [
      `Strona ${page} z ${pages}`,
      'Tytuł strony',
      `Tytuł strony Strona ${page} z ${pages}`,
      page === 1 ? null : `Połącz ze stroną ${page - 1}`,
    ],
    remove: 'Usuń stronę',
    deleted: (page: number) => `Usunięto stronę ${page}`,
  },
])('the page heads in $locale', ({ locale, names, remove, deleted }) => {
  /** The heads of `pages` pages, numbered. */
  const all = (pages: number) => Array.from({ length: pages }, (_, i) => names(i + 1, pages));
  const threePages = doc(
    '<astl-page id="p1" label="Rozgrzewka"><p>Jeden.</p></astl-page><astl-page id="p2"><p>Dwa.</p></astl-page>' +
      '<astl-page id="p3"><p>Trzy.</p></astl-page>',
  );

  it('number every page of all, label its title field and name it and the join button after it: 44px, axe', async () => {
    const { editor } = await mountEditor({ value: threePages, attributes: { locale }, width: 390 });
    // Every control has a name of its own, which holds the text it shows.
    expect(heads(editor)).toEqual(all(3));
    const buttons = joinButtons(editor);
    expect(buttons.map((b) => b.closest('.astl-page'))).toEqual(
      [...editor.querySelectorAll('.astl-page')].slice(1),
    );
    for (const button of buttons) {
      expect(button.lang).toBe(locale);
      const box = button.getBoundingClientRect();
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
    for (const number of editor.querySelectorAll<HTMLElement>('.astl-page-number, .astl-page-title'))
      expect(number.lang).toBe(locale);
    // The label is on show above an empty title field too, and a press on it puts the cursor in the field.
    const label = editor.querySelectorAll<HTMLElement>('.astl-page-title')[1] as HTMLElement;
    expect(label.checkVisibility()).toBe(true);
    await userEvent.click(label);
    expect(document.activeElement).toBe(editor.querySelectorAll('.astl-page-label')[1]);
    const editing = surface(editor) as HTMLElement;
    expect(editing.scrollWidth).toBeLessThanOrEqual(editing.clientWidth);
    await expectNoSeriousViolations(editor);
  });

  it('joins its page to the one before from the keyboard; the cursor goes to the joined content', async () => {
    const { editor } = await mountEditor({ value: threePages, attributes: { locale } });
    // From the page's title, Tab reaches its join button.
    await userEvent.click(editor.querySelectorAll('.astl-page-label')[2] as HTMLElement);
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
    expect(heads(editor)).toEqual(all(2));
    await userEvent.keyboard(mod('z'));
    expect(editor.value).toBe(threePages);
    expect(heads(editor)).toEqual(all(3));
  });

  it('delete their page with its content from the keyboard, the cursor at the start of the page before', async () => {
    const { editor } = await mountEditor({ value: threePages, attributes: { locale }, width: 390 });
    // On every page while there are others, named by its text and the page's number: 44px.
    const buttons = deleteButtons(editor);
    expect(buttons.map((b) => b.closest('.astl-page'))).toEqual([...editor.querySelectorAll('.astl-page')]);
    for (const [i, button] of buttons.entries()) {
      const name = `${remove} ${names(i + 1, 3)[0]}`;
      expect(screen.getByRole('button', { name, exact: true }).query()).toBe(button);
      expect(button.lang).toBe(locale);
      const box = button.getBoundingClientRect();
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
    // From the page's title, Tab reaches its join button, then its delete button.
    await userEvent.click(editor.querySelectorAll('.astl-page-label')[1] as HTMLElement);
    await userEvent.keyboard('{Tab}{Tab}');
    expect(document.activeElement).toBe(buttons[1]);
    await userEvent.keyboard('{Enter}');
    expect(editor.value).toBe(
      doc(
        '<astl-page id="p1" label="Rozgrzewka"><p>Jeden.</p></astl-page><astl-page id="p3"><p>Trzy.</p></astl-page>',
      ),
    );
    expect(document.activeElement).toBe(surface(editor));
    expect(caret(editor)).toEqual({ page: 1, block: 'Jeden.', offset: 0 });
    expect(heads(editor)).toEqual(all(2));
    expect(await status(editor)).toBe(deleted(2));
    await userEvent.keyboard(mod('z'));
    expect(editor.value).toBe(threePages);
    expect(heads(editor)).toEqual(all(3));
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

  it('number the pages again after a page break before them', async () => {
    const { editor } = await mountEditor({ value: threePages, attributes: { locale } });
    await caretBefore(editor, 'Jeden.');
    await userEvent.keyboard(mod('{Enter}'));
    expect(heads(editor)).toEqual(all(4));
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
