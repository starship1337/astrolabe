/**
 * Reference sheets in the TipTap surface: after the pages, each under a head of its own (its number, its paper, "Delete
 * sheet" and its title), added from the insert menu and the adapter (`addReference`, `removeReference`), one undo step
 * each, said on the status line. Pages, their commands and their keys stop at the sheets, a sheet's blocks move and go
 * as a page's do, and with the cursor in a sheet the menus offer only what may stand there.
 */

import type { EditorStyles } from '@astl/core';
import type { AstlPlayer } from '@astl/player';
import { afterEach, describe, expect, it } from 'vitest';
import { page as screen, userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  caretBefore,
  expectNoOverflow,
  kit,
  mountEditor,
  openMenu,
  settled,
  surface,
  tiptap,
} from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

/** The platform's shortcut: Cmd on macOS, Ctrl elsewhere. */
const mod = (key: string) => `{ControlOrMeta>}${key}{/ControlOrMeta}`;

const doc = (body: string) => `<astl-doc lang="pl">${body}</astl-doc>`;
const PAGE_1 = '<astl-page id="p1" label="Rozgrzewka"><p>Jeden.</p></astl-page>';
const PAGE_2 = '<astl-page id="p2"><p>Dwa.</p></astl-page>';
const NOTE = '<astl-callout id="note" kind="tip"><p>Pamiętaj.</p></astl-callout>';
const RULES = `<astl-reference id="rules" label="Zasady" paper="squares"><p>Reguła.</p>${NOTE}<p>Wyjątek.</p></astl-reference>`;
const WORDS = '<astl-reference id="words" label="Słówka"><p>Kot.</p></astl-reference>';
const SOURCE = doc(PAGE_1 + PAGE_2 + RULES + WORDS);
/** A sheet as `addReference` makes it. */
const fresh = (n: number) => `<astl-reference id="reference-${n}" label=""><p></p></astl-reference>`;
/** The first of those, titled and written in. */
const written = (label: string, body: string) =>
  `<astl-reference id="reference-1" label="${label}"><p>${body}</p></astl-reference>`;

const sheets = (editor: AstlEditor) => [...editor.querySelectorAll<HTMLElement>('.astl-reference')];
const numbers = (editor: AstlEditor) => [...editor.querySelectorAll('.astl-page-number')].map(text);
const titleOf = (sheet: HTMLElement | undefined) =>
  sheet?.querySelector('.astl-page-label') as HTMLInputElement;
const paperOf = (sheet: HTMLElement | undefined) =>
  sheet?.querySelector('.astl-page-paper select') as HTMLSelectElement;
const deleteOf = (sheet: HTMLElement | undefined) =>
  sheet?.querySelector('.astl-page-delete') as HTMLButtonElement;
/** The controls a sheet's head draws, as their `data-action`. */
const actions = (sheet: HTMLElement | undefined) =>
  [...(sheet?.querySelectorAll<HTMLElement>('.astl-page-head button, .astl-page-head select') ?? [])].flatMap(
    (control) => (control.checkVisibility() ? [control.dataset.action] : []),
  );

/** The status line's text, or null while it has nothing to say. */
async function status(editor: AstlEditor): Promise<string | null> {
  await settled(editor);
  const line = root(editor).querySelector<HTMLElement>('.status');
  return line === null || line.classList.contains('idle') ? null : text(line);
}

function adapterOf(editor: AstlEditor) {
  const { adapter } = editor;
  if (adapter?.addReference === undefined || adapter.removeReference === undefined)
    throw new Error('no reference methods');
  return { ...adapter, addReference: adapter.addReference, removeReference: adapter.removeReference };
}

describe.each([
  {
    locale: 'pl',
    pages: ['Strona 1 z 2', 'Strona 2 z 2'],
    number: (n: number) => `Materiał ${n} z 2`,
    titleName: (n: number) => `Tytuł materiału ${n}`,
    placeholder: 'Tytuł materiału',
    paper: 'Papier',
    remove: 'Usuń materiał',
    added: (n: number) => `Dodano materiał ${n}`,
    deleted: (n: number) => `Usunięto materiał ${n}`,
    papers: ['Papier materiału 1: linie', 'Papier materiału 1: jak w całym ćwiczeniu'],
  },
  {
    locale: 'en',
    pages: ['Page 1 of 2', 'Page 2 of 2'],
    number: (n: number) => `Reference ${n} of 2`,
    titleName: (n: number) => `Title of reference ${n}`,
    placeholder: 'Sheet title',
    paper: 'Paper',
    remove: 'Delete sheet',
    added: (n: number) => `Reference ${n} added`,
    deleted: (n: number) => `Deleted reference ${n}`,
    papers: ['Paper of reference 1: lines', 'Paper of reference 1: as in the whole exercise'],
  },
])('the head of a sheet in $locale', (texts) => {
  const { locale } = texts;

  it('has its number among the sheets, its paper, a delete button and its title, each named; no overflow, axe', async () => {
    const mounted = await mountEditor({ value: SOURCE, attributes: { locale }, width: 320 });
    const { editor } = mounted;
    expect(editor.value).toBe(SOURCE);
    expect(numbers(editor)).toEqual([...texts.pages, texts.number(1), texts.number(2)]);
    const both = sheets(editor);
    expect(both.map(actions)).toEqual([
      ['paper', 'delete'],
      ['paper', 'delete'],
    ]);
    expect(both.map((sheet) => titleOf(sheet).value)).toEqual(['Zasady', 'Słówka']);
    expect(both.map((sheet) => paperOf(sheet).value)).toEqual(['squares', '']);
    for (const [i, sheet] of both.entries()) {
      const n = i + 1;
      const [input, paper, remove] = [titleOf(sheet), paperOf(sheet), deleteOf(sheet)];
      const named = (role: 'textbox' | 'combobox' | 'button', name: string) =>
        screen.getByRole(role, { name, exact: true }).query();
      expect(named('textbox', texts.titleName(n))).toBe(input);
      expect(named('combobox', `${texts.paper} ${texts.number(n)}`)).toBe(paper);
      expect(named('button', `${texts.remove} ${texts.number(n)}`)).toBe(remove);
      expect([input.placeholder, input.required]).toEqual([texts.placeholder, true]);
      expect([remove.lang, sheet.querySelector<HTMLElement>('.astl-page-number')?.lang]).toEqual([
        locale,
        locale,
      ]);
      for (const control of [paper, remove]) {
        expect(control.getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
        expect(control.getBoundingClientRect().height).toBeLessThanOrEqual(28.5);
      }
    }
    expectNoOverflow(mounted);
    await expectNoSeriousViolations(editor);
  });

  it('keeps its number when a browser extension styles the text and the sheets are drawn again', async () => {
    const { editor } = await mountEditor({ value: SOURCE, attributes: { locale } });
    const [first] = sheets(editor);
    for (const line of editor.querySelectorAll<HTMLElement>('.astl-reference p')) line.style.color = 'red';
    await waitFor(() => sheets(editor)[0] !== first);
    expect(numbers(editor)).toEqual([...texts.pages, texts.number(1), texts.number(2)]);
    expect(sheets(editor).map((sheet) => titleOf(sheet).getAttribute('aria-label'))).toEqual([
      texts.titleName(1),
      texts.titleName(2),
    ]);
  });

  it('writes its title and its paper on the sheet, one undo step for the paper, and says so', async () => {
    const { editor } = await mountEditor({ value: SOURCE, attributes: { locale } });
    const [first] = sheets(editor);
    await userEvent.fill(titleOf(first), 'Reguły');
    expect(editor.value).toBe(SOURCE.replace('label="Zasady"', 'label="Reguły"'));
    // Emptied, the title stays asked for: a sheet needs one, and the issues say so.
    await userEvent.fill(titleOf(first), '');
    expect(editor.value).toBe(SOURCE.replace('label="Zasady"', 'label=""'));
    expect(titleOf(first).checkVisibility()).toBe(true);
    await waitFor(() => kit(editor).issues.issues?.some((issue) => issue.at.page === 'rules'));
    await userEvent.fill(titleOf(first), 'Zasady');
    expect(editor.value).toBe(SOURCE);
    await userEvent.selectOptions(paperOf(first), 'lines');
    expect(editor.value).toBe(SOURCE.replace('paper="squares"', 'paper="lines"'));
    expect(await status(editor)).toBe(texts.papers[0]);
    await userEvent.selectOptions(paperOf(first), '');
    expect(editor.value).toBe(SOURCE.replace(' paper="squares"', ''));
    expect(await status(editor)).toBe(texts.papers[1]);
    editor.adapter?.undo?.();
    expect(editor.value).toBe(SOURCE.replace('paper="squares"', 'paper="lines"'));
    expect(paperOf(first).value).toBe('lines');
    editor.adapter?.undo?.();
    expect(editor.value).toBe(SOURCE);
  });

  it("takes a title typed in one go as one undo step beside the new sheet's, and Enter goes on to the text under it", async () => {
    const { editor } = await mountEditor({ value: SOURCE, attributes: { locale } });
    editor.adapter?.addReference?.();
    await waitFor(() => document.activeElement === titleOf(sheets(editor)[2]));
    await userEvent.keyboard('Wzory{Enter}Pole');
    const values = ['', fresh(1), written('Wzory', ''), written('Wzory', 'Pole')].map((sheet) =>
      doc(PAGE_1 + PAGE_2 + RULES + WORDS + sheet),
    );
    expect(editor.value).toBe(values.pop());
    for (const value of values.reverse()) {
      expect(editor.adapter?.undo?.()).toBe(true);
      expect(editor.value).toBe(value);
    }
  });

  it('deletes its sheet in one undo step, the cursor in the sheet before, else the next, else the last page', async () => {
    const { editor } = await mountEditor({ value: SOURCE, attributes: { locale } });
    const place = () => editor.adapter?.getCursor?.();
    deleteOf(sheets(editor)[1]).focus();
    await userEvent.keyboard('{Enter}');
    expect(editor.value).toBe(doc(PAGE_1 + PAGE_2 + RULES));
    expect(document.activeElement).toBe(surface(editor));
    expect(place()).toEqual({ page: 'rules', index: 0, reference: true });
    expect(await status(editor)).toBe(texts.deleted(2));
    await userEvent.keyboard(mod('z'));
    expect(editor.value).toBe(SOURCE);
    await userEvent.click(deleteOf(sheets(editor)[0]));
    expect(editor.value).toBe(doc(PAGE_1 + PAGE_2 + WORDS));
    expect(place()).toEqual({ page: 'words', index: 0, reference: true });
    expect(await status(editor)).toBe(texts.deleted(1));
    await userEvent.click(deleteOf(sheets(editor)[0]));
    expect(editor.value).toBe(doc(PAGE_1 + PAGE_2));
    // The author writes on at the end of the last page.
    await new Promise((resolve) => setTimeout(resolve, 50));
    await userEvent.keyboard(' Dalej.');
    expect(editor.value).toBe(doc(PAGE_1 + PAGE_2.replace('Dwa.', 'Dwa. Dalej.')));
  });

  it('comes with a sheet from the insert menu, its title focused to type, and the status line says it', async () => {
    const { editor } = await mountEditor({ value: SOURCE, attributes: { locale } });
    await caretAfter(editor, 'Jeden');
    const press = async () => {
      const menu = root(await openMenu(editor));
      await userEvent.click(menu.querySelector('[data-content="reference"]') as HTMLElement);
      await settled(editor);
    };
    await press();
    // From a page, after the last sheet.
    expect(editor.value).toBe(doc(PAGE_1 + PAGE_2 + RULES + WORDS + fresh(1)));
    expect(deepActiveElement()).toBe(titleOf(sheets(editor)[2]));
    expect(await status(editor)).toBe(texts.added(3));
    await userEvent.keyboard('Wzory');
    expect(titleOf(sheets(editor)[2]).value).toBe('Wzory');
    expect(editor.value).toContain('<astl-reference id="reference-1" label="Wzory">');
    // From a sheet, after it.
    await caretAfter(editor, 'Reguła');
    await press();
    expect(sheets(editor).map((sheet) => titleOf(sheet).value)).toEqual(['Zasady', '', 'Słówka', 'Wzory']);
    expect(deepActiveElement()).toBe(titleOf(sheets(editor)[1]));
    expect(await status(editor)).toBe(texts.added(2));
  });
});

it('stands apart from what is before it as a page does, after pages and after loose content', async () => {
  const { editor } = await mountEditor({ value: SOURCE });
  const line = (element: Element | null | undefined) => {
    const { borderBlockStartWidth, borderBlockStartColor, marginBlockStart, paddingBlockStart } =
      getComputedStyle(element as Element);
    return { borderBlockStartWidth, borderBlockStartColor, marginBlockStart, paddingBlockStart };
  };
  const between = line(editor.querySelectorAll('.astl-page')[1]);
  expect(between.borderBlockStartWidth).toBe('2px');
  expect(sheets(editor).map(line)).toEqual([between, between]);
  editor.value = doc(`<p>Jeden.</p>${WORDS}`);
  await settled(editor);
  expect(sheets(editor).map(line)).toEqual([between]);
});

it('keeps the headings of a sheet no larger than its title, as the player does, unless the author gives one a size', async () => {
  const headings = '<h2>Postać ogólna</h2><h3>Ramiona</h3><h4>W górę</h4><p>Gdy a jest dodatnie.</p>';
  const sheet = (more: string) =>
    `<astl-reference id="r" label="Funkcja">${headings}${more}</astl-reference>`;
  const { editor } = await mountEditor({ value: doc(sheet('<h2 style="font-size: 30px">Uwaga</h2>')) });
  const sizeOf = (selector: string) =>
    Number.parseFloat(getComputedStyle(sheets(editor)[0]?.querySelector(selector) as Element).fontSize);
  const all = ['.astl-page-label', 'h2', 'h3', 'h4', 'p'].map(sizeOf);
  expect(all).toEqual([...all].sort((a, b) => b - a));
  expect(sizeOf('h2')).toBeGreaterThan(sizeOf('p'));
  expect(sizeOf('h2:last-child')).toBe(30);
  editor.value = `<astl-doc lang="pl"><astl-style for="h2" style="font-size: 28px"></astl-style>${sheet('')}</astl-doc>`;
  await settled(editor);
  expect(sizeOf('h2')).toBe(28);
});

describe('a source', () => {
  it('has its sheets after its pages or its content, in their order, and one out of its place beside them', async () => {
    const { editor } = await mountEditor({ value: doc(RULES + PAGE_1 + WORDS + PAGE_2) });
    expect(editor.value).toBe(SOURCE);
    editor.value = doc(`${WORDS}<p>Jeden.</p>${RULES}<p>Dwa.</p>`);
    expect(editor.value).toBe(doc(`<p>Jeden.</p><p>Dwa.</p>${WORDS}${RULES}`));
    // On a page, and in a sheet: kept whole, as sheets of the document's.
    editor.value = doc(
      `<astl-page id="p1"><p>Jeden.</p>${WORDS}</astl-page>` +
        `<astl-reference id="outer" label="A"><p>Na zewnątrz.</p>${RULES}</astl-reference>`,
    );
    expect(editor.value).toBe(
      doc(
        `<astl-page id="p1"><p>Jeden.</p></astl-page>${WORDS}` +
          `<astl-reference id="outer" label="A"><p>Na zewnątrz.</p></astl-reference>${RULES}`,
      ),
    );
    // Only sheets: a document has content of its own too.
    editor.value = doc(WORDS);
    expect(editor.value).toBe(doc(`<p></p>${WORDS}`));
  });

  it('keeps what may not stand in a sheet, for the issues to name it: drawn as on a page, with no Check of its own', async () => {
    const gaps =
      '<p>Kot <astl-gap id="g1" answer="miauczy"></astl-gap>, pies <astl-gap id="g2" answer="szczeka"></astl-gap>.</p>';
    const value = doc(
      `${gaps}<astl-reference id="words" label="Słówka">${gaps.replace('g1', 'g3').replace('g2', 'g4')}</astl-reference>`,
    );
    const { editor } = await mountEditor({ value });
    expect(editor.value).toBe(value);
    await waitFor(
      () => kit(editor).issues.issues?.filter((i) => i.code === 'REFERENCE_QUESTION').length === 2,
    );
    const auto = [...(surface(editor)?.querySelectorAll('.astl-check-auto') ?? [])];
    expect(auto.map((check) => check.closest('.astl-reference'))).toEqual([null]);
  });

  it('shows a rule for sheets on their content, not on their heads or the pages', async () => {
    const rule = '<astl-style for="astl-reference" style="color: rgb(1, 2, 3)"></astl-style>';
    const { editor } = await mountEditor({ value: doc(`${rule}${PAGE_1}${WORDS}`) });
    expect(editor.value).toBe(doc(`${rule}${PAGE_1}${WORDS}`));
    const colorOf = (needle: string) => {
      const p = [...(surface(editor)?.querySelectorAll('p') ?? [])].find((one) => text(one) === needle);
      return getComputedStyle(p as Element).color;
    };
    expect(colorOf('Kot.')).toBe('rgb(1, 2, 3)');
    expect(colorOf('Jeden.')).not.toBe('rgb(1, 2, 3)');
    const number = sheets(editor)[0]?.querySelector('.astl-page-number') as Element;
    expect(getComputedStyle(number).color).not.toBe('rgb(1, 2, 3)');
  });

  it('gives a pasted sheet an id of its own', async () => {
    const { editor } = await mountEditor({ value: doc(PAGE_1 + WORDS) });
    const { view } = tiptap(editor);
    const { state } = view;
    // The whole sheet, copied and put after itself, as a drag with a copy does.
    const from = (state.doc.firstChild?.nodeSize ?? 0) + (state.doc.child(1).nodeSize ?? 0);
    view.dispatch(state.tr.insert(from, state.doc.child(1)).setMeta('uiEvent', 'drop'));
    await settled(editor);
    expect(editor.value).toBe(doc(PAGE_1 + WORDS + WORDS.replace('id="words"', 'id="reference-1"')));
  });
});

describe('the adapter', () => {
  it('adds a sheet after the one named, else after the last: a fresh id, its title focused, one undo step each', async () => {
    const { editor } = await mountEditor({ value: doc(`<p>Jeden.</p>${WORDS}`) });
    const adapter = adapterOf(editor);
    const values = [editor.value];
    const titled = (n: number) => waitFor(() => document.activeElement === titleOf(sheets(editor)[n]));
    expect(adapter.addReference()).toBe('reference-1');
    // A command's end, as a toolbar's: the focus back to the text. The title takes it all the same.
    adapter.focus?.();
    // A document without pages gets none.
    values.push(doc(`<p>Jeden.</p>${WORDS}${fresh(1)}`));
    expect(editor.value).toBe(values[1]);
    expect(adapter.getCursor?.()).toEqual({ page: 'reference-1', index: 0, reference: true });
    await titled(1);
    expect(adapter.addReference('words')).toBe('reference-2');
    values.push(doc(`<p>Jeden.</p>${WORDS}${fresh(2)}${fresh(1)}`));
    expect(editor.value).toBe(values[2]);
    // An id that is no sheet's: after the last one.
    expect(adapter.addReference('nope')).toBe('reference-3');
    values.push(doc(`<p>Jeden.</p>${WORDS}${fresh(2)}${fresh(1)}${fresh(3)}`));
    expect(editor.value).toBe(values[3]);
    await titled(3);
    (surface(editor) as HTMLElement).focus();
    values.pop();
    for (const value of values.reverse()) {
      await userEvent.keyboard(mod('z'));
      expect(editor.value).toBe(value);
    }
  });

  it('deletes a sheet: refusals, one undo step', async () => {
    const { editor } = await mountEditor({ value: SOURCE });
    const adapter = adapterOf(editor);
    for (const id of ['nope', 'p1', 'note']) expect(adapter.removeReference(id), id).toBe(false);
    expect(adapter.removePage?.('rules')).toBe(false);
    expect(adapter.mergePage?.('rules')).toBe(false);
    expect(editor.value).toBe(SOURCE);
    expect(adapter.removeReference('rules')).toBe(true);
    expect(editor.value).toBe(doc(PAGE_1 + PAGE_2 + WORDS));
    adapter.undo?.();
    expect(editor.value).toBe(SOURCE);
  });

  it('goes to a sheet by its id, sets its paper, and says which sheet the cursor is in', async () => {
    const { editor } = await mountEditor({ value: SOURCE });
    const adapter = adapterOf(editor);
    const places: unknown[] = [];
    const off = adapter.onCursorChange?.(() => places.push(adapter.getCursor?.()));
    adapter.select('words');
    expect(places.at(-1)).toEqual({ page: 'words', index: 0, reference: true });
    adapter.select('p2');
    expect(places.at(-1)).toEqual({ page: 'p2', index: 0 });
    off?.();
    expect(adapter.setPagePaper?.('dots', 'words')).toBe(true);
    expect(adapter.setPagePaper?.('dots', 'words')).toBe(false);
    expect(editor.value).toBe(SOURCE.replace('label="Słówka"', 'label="Słówka" paper="dots"'));
    expect(paperOf(sheets(editor)[1]).value).toBe('dots');
  });

  it('brings a sheet it goes to to the top, from above it and from below', async () => {
    const lines = '<p>Jeszcze.</p>'.repeat(20);
    const { editor, column } = await mountEditor({
      value: SOURCE.replace(/<\/astl-(page|reference)>/g, `${lines}$&`),
    });
    column.style.blockSize = '400px';
    for (const [id, n] of [
      ['words', 1],
      ['rules', 0],
    ] as const) {
      adapterOf(editor).select(id);
      const top = sheets(editor)[n]?.getBoundingClientRect().top ?? Number.NaN;
      // ProseMirror's 5px margin, as a picked page has.
      expect(Math.abs(top - column.getBoundingClientRect().top - 5), id).toBeLessThanOrEqual(1.5);
    }
  });

  it('moves and deletes the blocks of a sheet as the outline lists them, never out of it', async () => {
    const { editor } = await mountEditor({ value: SOURCE });
    const adapter = adapterOf(editor);
    const blocks = () => {
      const { pages, references } = editor.authoring.outline(editor.value);
      return [...pages, ...references].map((one) => [one.id, one.blocks.map((b) => b.id ?? b.kind)]);
    };
    expect(blocks()).toEqual([
      ['p1', ['text']],
      ['p2', ['text']],
      ['rules', ['text', 'note', 'text']],
      ['words', ['text']],
    ]);
    adapter.select('note');
    expect(adapter.getCursor?.()).toEqual({ page: 'rules', index: 1, reference: true });
    expect(adapter.moveBlock?.({ page: 'rules', index: 1 }, 'up')).toBe(true);
    expect(adapter.getCursor?.()).toEqual({ page: 'rules', index: 0, reference: true });
    expect(blocks()[2]).toEqual(['rules', ['note', 'text']]);
    expect(adapter.moveBlock?.({ page: 'rules', index: 0 }, 'up')).toBe(false);
    expect(adapter.moveBlock?.({ page: 'words', index: 0 }, 'down')).toBe(false);
    expect(adapter.removeBlock?.({ page: 'rules', index: 1 })).toBe(true);
    expect(adapter.removeBlock?.({ page: 'words', index: 0 })).toBe(true);
    expect(editor.value).toBe(
      doc(
        `${PAGE_1}${PAGE_2}<astl-reference id="rules" label="Zasady" paper="squares">${NOTE}</astl-reference>` +
          '<astl-reference id="words" label="Słówka"><p></p></astl-reference>',
      ),
    );
  });

  it('keeps the blocks of a document without pages to themselves beside its sheets', async () => {
    const value = doc(`${NOTE}<p>Jeden.</p>${WORDS}`);
    const { editor } = await mountEditor({ value });
    const adapter = adapterOf(editor);
    await caretAfter(editor, 'Jeden');
    expect(adapter.getCursor?.()).toEqual({ page: null, index: 1 });
    expect(adapter.moveBlock?.({ page: null, index: 1 }, 'down')).toBe(false);
    expect(adapter.removeBlock?.({ page: null, index: 1 })).toBe(true);
    expect(editor.value).toBe(doc(NOTE + WORDS));
    // The only block leaves a paragraph to write in.
    expect(adapter.removeBlock?.({ page: null, index: 0 })).toBe(true);
    expect(editor.value).toBe(doc(`<p></p>${WORDS}`));
    expect(adapter.getCursor?.()).toEqual({ page: null, index: 0 });
  });

  it('puts a block after the one with the cursor in the sheet, with pages and without', async () => {
    for (const content of [PAGE_1, '<p>Jeden.</p>']) {
      const { editor } = await mountEditor({ value: doc(content + RULES) });
      await caretAfter(editor, 'Reguł');
      editor.adapter?.insert('<table><tbody><tr><td>x</td></tr></tbody></table>');
      expect(editor.value).toContain(
        `<p>Reguła.</p><table><tbody><tr><td>x</td></tr></tbody></table>${NOTE}`,
      );
      editor.remove();
    }
  });
});

describe('the pages', () => {
  it('are numbered, added, broken and deleted as if the sheets were not there', async () => {
    const { editor } = await mountEditor({ value: doc(PAGE_1 + WORDS), attributes: { locale: 'pl' } });
    const adapter = adapterOf(editor);
    const removeButton = () => editor.querySelector<HTMLElement>('.astl-page .astl-page-delete');
    // The only page: nothing deletes it.
    expect(removeButton()?.checkVisibility()).toBe(false);
    expect(adapter.removePage?.('p1')).toBe(false);
    expect(adapter.setPageCheck?.(true)).toBe(true);
    expect(await status(editor)).toBe('Strona 1 ma teraz własne sprawdzanie.');
    expect(adapter.setPageCheck?.(false)).toBe(true);
    // A new page goes before the sheets.
    expect(adapter.addPage?.()).toBe('page-1');
    expect(editor.value).toBe(doc(`${PAGE_1}<astl-page id="page-1"><p></p></astl-page>${WORDS}`));
    expect(await status(editor)).toBe('Dodano stronę 2');
    expect(numbers(editor)).toEqual(['Strona 1 z 2', 'Strona 2 z 2', 'Materiał 1 z 1']);
    expect(removeButton()?.checkVisibility()).toBe(true);
    // No page breaks in a sheet.
    await caretBefore(editor, 'Kot.');
    const before = editor.value;
    expect(adapter.splitPage?.()).toBeNull();
    await userEvent.keyboard(mod('{Enter}'));
    expect(editor.value).toBe(before);
  });

  it('are made of the content alone of a document without pages', async () => {
    const { editor } = await mountEditor({ value: doc(`<p>Jeden.</p><p>Dwa.</p>${WORDS}`) });
    const value = editor.value;
    await caretBefore(editor, 'Dwa.');
    await userEvent.keyboard(mod('{Enter}'));
    expect(editor.value).toBe(
      doc(
        `<astl-page id="page-1"><p>Jeden.</p></astl-page><astl-page id="page-2"><p>Dwa.</p></astl-page>${WORDS}`,
      ),
    );
    await userEvent.keyboard(mod('z'));
    expect(editor.value).toBe(value);
    // The cursor in the sheet: still nothing to break there.
    await caretAfter(editor, 'Kot');
    await userEvent.keyboard(mod('{Enter}'));
    expect(editor.value).toBe(value);
    expect(editor.adapter?.setPageCheck?.(true)).toBe(true);
    expect(editor.value).toBe(
      doc(`<astl-page id="page-1" check=""><p>Jeden.</p><p>Dwa.</p></astl-page>${WORDS}`),
    );
  });
});

describe('a document without pages', () => {
  const style = (edit: (style: EditorStyles) => boolean | undefined) => (editor: AstlEditor) => {
    if (editor.adapter?.style) expect(edit(editor.adapter.style)).toBe(true);
  };
  it.each<[string, string, (editor: AstlEditor) => unknown]>([
    [
      'a frame',
      '<astl-box><astl-box-title>Tytuł</astl-box-title><p>Tekst.</p></astl-box>',
      style((one) => one.editFrame?.('delete')),
    ],
    [
      'a layout',
      '<astl-columns><astl-column><p>Tekst.</p></astl-column><astl-column><p>Obok.</p></astl-column></astl-columns>',
      style((one) => one.editLayout?.('delete')),
    ],
    [
      'a table',
      '<table><tbody><tr><td>Tekst.</td></tr></tbody></table>',
      style((one) => one.editTable?.('delete')),
    ],
    [
      'a diagram',
      '<astl-diagram id="d1" shape="tree"><astl-node>Tekst.</astl-node></astl-diagram>',
      style((one) => one.editDiagram?.('delete')),
    ],
    [
      'a chart',
      '<astl-chart id="c1" type="bar"><table><caption>Tekst.</caption><tbody><tr><th></th><th scope="col">A</th></tr>' +
        '<tr><th scope="row">B</th><td>1</td></tr></tbody></table></astl-chart>',
      style((one) => one.editChart?.('delete')),
    ],
    [
      'help',
      '<astl-hint><p>Tekst.</p></astl-hint>',
      (editor) => userEvent.click(editor.querySelector('.astl-help-remove') as HTMLElement),
    ],
  ])('keeps a line to write in where %s, its only block, was', async (_, block, remove) => {
    const { editor } = await mountEditor({ value: doc(block + WORDS) });
    await caretAfter(editor, 'Tekst');
    await remove(editor);
    expect(editor.value).toBe(doc(`<p></p>${WORDS}`));
    expect(editor.adapter?.getCursor?.()).toEqual({ page: null, index: 0 });
  });

  it('takes what is typed after a diagram that ends it as a paragraph of its own, before its sheets', async () => {
    const chain = '<astl-diagram id="d1" shape="chain"><astl-node>Tekst.</astl-node></astl-diagram>';
    const { editor } = await mountEditor({ value: doc(chain + WORDS) });
    await caretAfter(editor, 'Tekst.');
    for (const key of ['{ArrowRight}', 'Dalej.']) {
      await userEvent.keyboard(key);
      await settled(editor);
    }
    expect(editor.value).toBe(doc(`${chain}<p>Dalej.</p>${WORDS}`));
  });

  it('has a line to go on writing after a block that ends it, before its sheets', async () => {
    for (const block of [
      '<astl-columns><astl-column><p></p></astl-column><astl-column><p></p></astl-column></astl-columns>',
      '<astl-box><p></p></astl-box>',
      '<table><tbody><tr><td></td></tr></tbody></table>',
      '<hr>',
    ]) {
      const { editor } = await mountEditor({ value: doc(`<p>Jeden.</p>${WORDS}`) });
      await caretAfter(editor, 'Jeden.');
      const { adapter } = editor;
      if (block === '<hr>') adapter?.insert(block);
      else adapter?.style?.insertLayout(block);
      expect(editor.value).toBe(doc(`<p>Jeden.</p>${block}<p></p>${WORDS}`));
      editor.remove();
    }
  });
});

it('neither Backspace at its start nor Delete before it takes anything out of a sheet or into one', async () => {
  for (const content of [PAGE_1 + PAGE_2, '<p>Dwa.</p>']) {
    const value = doc(content + RULES + WORDS);
    const { editor } = await mountEditor({ value });
    const drawn = () => editor.querySelectorAll('.astl-page-head').length;
    const heads = drawn();
    for (const [needle, key] of [
      ['Reguła.', '{Backspace}'],
      ['Kot.', '{Backspace}'],
    ] as const) {
      await caretBefore(editor, needle);
      await userEvent.keyboard(key.repeat(2));
      expect(editor.value, `${key} before ${needle}`).toBe(value);
    }
    for (const needle of ['Dwa.', 'Wyjątek.', 'Kot.']) {
      await caretAfter(editor, needle);
      await userEvent.keyboard('{Delete}'.repeat(2));
      expect(editor.value, `{Delete} after ${needle}`).toBe(value);
    }
    // The heads are no text of the document: the browser's own Backspace takes none away.
    expect(drawn()).toBe(heads);
    editor.remove();
  }
});

describe('with the cursor in a sheet', () => {
  /** What the open menu offers: tags (with their starter) and kit items. */
  const offered = (editor: AstlEditor) =>
    [...root(kit(editor).menu).querySelectorAll<HTMLElement>('button.insert')].map((b) =>
      b.dataset.template === undefined
        ? (b.dataset.tag ?? b.dataset.content ?? '')
        : `${b.dataset.tag}:${b.dataset.template}`,
    );
  const REFUSED = [
    'astl-gap',
    'astl-choice',
    'astl-word-bank',
    'astl-long-answer',
    'astl-drawing',
    'hint',
    'explanation',
    'feedback',
    'check',
    'page-break',
  ];

  it('the insert menus offer only what may stand there, and say so; on a page everything again', async () => {
    const { editor } = await mountEditor({ value: SOURCE, attributes: { locale: 'pl' } });
    const note = () => text(root(kit(editor).menu).querySelector('[part="reference-note"]'));
    await caretAfter(editor, 'Kot');
    await openMenu(editor);
    expect(offered(editor)).toEqual(
      expect.arrayContaining(['astl-callout', 'astl-video', 'picture', 'formula', 'badge', 'reference']),
    );
    expect(REFUSED.filter((one) => offered(editor).includes(one))).toEqual([]);
    expect(note()).toBe('W materiale: to, co uczeń czyta, bez pytań i pomocy do nich.');
    await expectNoSeriousViolations(editor);
    await openMenu(editor, 'templates');
    expect([...new Set(offered(editor).map((one) => one.split(':')[0]))].sort()).toEqual([
      'astl-flash-cards',
      'astl-video',
    ]);
    await openMenu(editor, 'layouts');
    expect(offered(editor)).toEqual(expect.arrayContaining(['layout-two', 'frame', 'rule', 'table']));
    expect(offered(editor)).not.toContain('task');
    // The cursor on a page: the menu follows.
    await caretAfter(editor, 'Jeden');
    await openMenu(editor);
    expect(REFUSED.filter((one) => !offered(editor).includes(one))).toEqual([]);
    expect(note()).toBe('');
  });

  it("the toolbar's own buttons for questions and page breaks are unavailable there", async () => {
    const { editor } = await mountEditor({ value: SOURCE });
    const { toolbar } = kit(editor);
    toolbar.featured = ['text', 'picture', 'astl-gap', 'astl-choice', 'astl-callout', 'page-break'];
    toolbar.layout = [['featured', 'wraps']];
    const unavailable = async () => {
      await settled(editor);
      return [...root(toolbar).querySelectorAll<HTMLElement>('.bar button[aria-disabled="true"]')].map(
        (b) => b.dataset.id,
      );
    };
    await caretAfter(editor, 'Kot');
    const wraps = [...root(toolbar).querySelectorAll<HTMLElement>('[data-id^="wrap-"]')].map(
      (b) => b.dataset.id,
    );
    expect(wraps.length).toBeGreaterThan(0);
    expect(await unavailable()).toEqual([
      'insert-astl-gap',
      'insert-astl-choice',
      'insert-page-break',
      ...wraps,
    ]);
    await caretAfter(editor, 'Jeden');
    expect(await unavailable()).toEqual([]);
  });
});

it('shows its sheets in the preview as the player does', async () => {
  const { editor } = await mountEditor({
    value: SOURCE.replace(
      'Jeden.',
      'Jeden <astl-gap id="g1" answer="raz"></astl-gap>, dwa <astl-gap id="g2" answer="para"></astl-gap>.',
    ),
    attributes: { locale: 'pl' },
  });
  const { preview } = kit(editor);
  await preview.refresh();
  expect(preview.state).toBe('ready');
  const player = root(preview.player as AstlPlayer);
  const button = await waitFor(() => player.querySelector<HTMLElement>('[part~="reference-button"]'));
  await userEvent.click(button);
  const items = await waitFor(() => {
    const drawn = [...player.querySelectorAll('[part~="contents-drawer"] [part~="contents-item"]')].map(text);
    return drawn.length > 0 ? drawn : null;
  });
  expect(items).toEqual(['Zasady', 'Słówka']);
});
