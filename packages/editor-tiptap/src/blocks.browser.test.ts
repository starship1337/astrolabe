/**
 * Blocks in `<astl-editor>` (TipTap), as an author meets them: each page a list of block cards whose heads give the
 * block's number, type and points with buttons to move and delete it, and "Add block" at the end; moves and deletes as
 * one undo step each, said on the status line; chips that show a component's answer; correct markers and "Add option"
 * on a question's options. Then the adapter's capabilities behind the toolbar: formats and their state, history, the
 * cursor's block, the selected text.
 */
import { THEMES } from '@astl/tokens';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectTargets, root, text, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import { caretAfter, kit, mountEditor, selectText, settled, surface } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

/** Two pages: a gap in text, a question worth 2, plain text; then a select, a drop and an empty gap, and their bank. */
const DOC =
  '<astl-doc lang="en"><astl-page id="p1" label="Animals">' +
  '<p>A cat is a <astl-gap id="g1" answer="mammal"><astl-alt>beast</astl-alt><astl-alt>animal</astl-alt></astl-gap>.</p>' +
  '<astl-choice id="q1" points="2"><astl-prompt>Which one flies?</astl-prompt>' +
  '<astl-option id="a" correct="">an owl</astl-option><astl-option id="b">a mole</astl-option></astl-choice>' +
  '<p>The end.</p>' +
  '</astl-page><astl-page id="p2" label="Words">' +
  '<p>Pick <astl-select id="s1"><astl-option id="c" correct="">cat</astl-option><astl-option id="d">dog</astl-option></astl-select>, ' +
  'drop <astl-drop id="d1" bank="days" answer="fri"></astl-drop>, write <astl-gap id="g2" answer=""></astl-gap>.</p>' +
  '<astl-word-bank id="days"><astl-word id="mon">Monday</astl-word><astl-word id="fri">Friday</astl-word></astl-word-bank>' +
  '</astl-page></astl-doc>';

/** The source of page 1 in DOC, block by block. */
const GAP_TEXT =
  '<p>A cat is a <astl-gap id="g1" answer="mammal"><astl-alt>beast</astl-alt><astl-alt>animal</astl-alt></astl-gap>.</p>';
const QUESTION =
  '<astl-choice id="q1" points="2"><astl-prompt>Which one flies?</astl-prompt>' +
  '<astl-option id="a" correct="">an owl</astl-option><astl-option id="b">a mole</astl-option></astl-choice>';
const END = '<p>The end.</p>';
const page1 = (editor: AstlEditor) =>
  /<astl-page id="p1" label="Animals">(.*?)<\/astl-page>/.exec(editor.value)?.[1] ?? '';

const heads = (editor: AstlEditor) => [
  ...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-card-head') ?? []),
];
/** What each head shows: its title, its points (a field's value, or its text), the names of its buttons on show. */
const shown = (editor: AstlEditor) =>
  heads(editor).map((head) => [
    text(head.querySelector('.astl-card-title')),
    head.querySelector('input')?.value ?? (text(head.querySelector('.astl-card-points')) || null),
    [...head.querySelectorAll<HTMLButtonElement>('button')].filter((b) => !b.hidden).map((b) => b.ariaLabel),
  ]);
const button = (editor: AstlEditor, name: string) =>
  [...(surface(editor)?.querySelectorAll<HTMLButtonElement>('button') ?? [])].find(
    (b) => b.ariaLabel === name,
  ) ?? null;
/** The status line's text, or null while it has nothing to say. */
const status = (editor: AstlEditor) => {
  const line = root(editor).querySelector('.status');
  return line === null || line.classList.contains('idle') ? null : text(line);
};
const undoKey = () => userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');
/** What `value` computes to for `property` in the editor's column (its theme's tokens), read from a probe. */
const computed = (column: HTMLElement, property: string, value: string) => {
  const probe = column.appendChild(document.createElement('div'));
  probe.style.setProperty(property, value);
  const out = getComputedStyle(probe).getPropertyValue(property);
  probe.remove();
  return out;
};
/** The card part (a node of a block) whose text holds `needle`. */
const part = (editor: AstlEditor, needle: string) =>
  [...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-card-part') ?? [])].find((p) =>
    text(p).includes(needle),
  ) as HTMLElement;

describe('block cards', () => {
  it('shows each page as cards: number, type and points in the head, buttons named by the number', async () => {
    const { editor } = await mountEditor({ value: DOC });
    expect(shown(editor)).toEqual([
      ['Block 1 · Gap', '1 pt', ['Move block 1 down', 'Delete block 1']],
      ['Block 2 · Closed question', '2', ['Move block 2 up', 'Move block 2 down', 'Delete block 2']],
      ['Block 3 · Text', null, ['Move block 3 up', 'Delete block 3']],
      ['Block 1 · Gap', '3 pts', ['Move block 1 down', 'Delete block 1']],
      ['Block 2 · Word bank', null, ['Move block 2 up', 'Delete block 2']],
    ]);
    // The question's points are a field named by its block; no head shows an id (#31).
    expect(heads(editor)[1]?.querySelector('input')?.ariaLabel).toBe('Points for block 2');
    expect(text(surface(editor)).match(/\b(g1|q1|s1|d1|g2|days)\b/)).toBeNull();
    expect(
      [...(surface(editor)?.querySelectorAll('.astl-add-block button') ?? [])].map((b) => text(b)),
    ).toEqual(['Add block', 'Add block']);
    // Pages stay stacked, each with its own cards.
    expect(surface(editor)?.querySelectorAll('.astl-page')).toHaveLength(2);
  });

  it('names every control in Polish too, with Polish plurals for points', async () => {
    const { editor } = await mountEditor({
      value: DOC.replace('lang="en"', 'lang="pl"'),
      attributes: { locale: 'pl' },
    });
    expect(shown(editor).map(([title, points]) => [title, points])).toEqual([
      ['Blok 1 · Luka', '1 pkt'],
      ['Blok 2 · Pytanie zamknięte', '2'],
      ['Blok 3 · Tekst', null],
      ['Blok 1 · Luka', '3 pkt'],
      ['Blok 2 · Bank słów', null],
    ]);
    expect(button(editor, 'Przesuń blok 2 w górę')).not.toBeNull();
    expect(button(editor, 'Usuń blok 3')).not.toBeNull();
    expect(text(surface(editor)?.querySelector('.astl-add-block'))).toBe('Dodaj blok');
  });

  it.each(THEMES)('keeps 44px targets and passes axe in the %s theme', async (theme) => {
    const { editor } = await mountEditor({ value: DOC, theme, width: 390 });
    expectTargets(surface(editor) as HTMLElement, `surface ${theme}`);
    await expectNoSeriousViolations(editor);
  });

  it('draws the delete button in the danger colour and the move buttons in ink', async () => {
    const { editor, column } = await mountEditor({ value: DOC });
    const color = (name: string) => getComputedStyle(button(editor, name) as HTMLButtonElement).color;
    expect(color('Delete block 2')).toBe(computed(column, 'color', 'var(--astl-danger)'));
    expect(color('Move block 2 up')).toBe(computed(column, 'color', 'var(--astl-ink)'));
  });

  it('keeps the points field 56px wide, a 44px target that shows three digits', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const field = heads(editor)[1]?.querySelector('input') as HTMLInputElement;
    field.value = '100';
    const box = field.getBoundingClientRect();
    expect(box.width).toBe(56);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(field.scrollWidth).toBeLessThanOrEqual(field.clientWidth);
  });

  it('moves a block down by its button: one undo step, said on the status line, the focus on its button', async () => {
    const { editor } = await mountEditor({ value: DOC });
    await userEvent.click(button(editor, 'Move block 2 down') as HTMLButtonElement);
    await settled(editor);
    expect(page1(editor)).toBe(GAP_TEXT + END + QUESTION);
    // The text before and after the question is one text block now: the question is block 2 of 2.
    expect(
      shown(editor)
        .slice(0, 2)
        .map(([title]) => title),
    ).toEqual(['Block 1 · Gap', 'Block 2 · Closed question']);
    expect(status(editor)).toBe('Block moved down, now block 2');
    // The moved block is last now: its own "up" button has the focus, ready for the next press.
    expect(deepActiveElement()?.ariaLabel).toBe('Move block 2 up');
    // Up again with the keyboard: past the whole text block. The undo key from its button undoes only that move.
    await userEvent.keyboard('{Enter}');
    await settled(editor);
    expect(page1(editor)).toBe(QUESTION + GAP_TEXT + END);
    expect(status(editor)).toBe('Block moved up, now block 1');
    expect(deepActiveElement()?.ariaLabel).toBe('Move block 1 down');
    await undoKey();
    await settled(editor);
    expect(page1(editor)).toBe(GAP_TEXT + END + QUESTION);
    // The undo gave the focus back to the text.
    expect(document.activeElement).toBe(surface(editor));
    expect(editor.adapter?.undo?.()).toBe(true);
    expect(page1(editor)).toBe(GAP_TEXT + QUESTION + END);
  });

  it('deletes a block by its button, one undo step; the only block of a page leaves an empty paragraph', async () => {
    const { editor } = await mountEditor({ value: DOC });
    await userEvent.click(button(editor, 'Delete block 2') as HTMLButtonElement);
    await settled(editor);
    expect(page1(editor)).toBe(GAP_TEXT + END);
    expect(status(editor)).toBe('Block 2 deleted');
    // The text around it is one block now, and its delete button has the focus.
    expect(deepActiveElement()?.ariaLabel).toBe('Delete block 1');
    await undoKey();
    await settled(editor);
    expect(page1(editor)).toBe(GAP_TEXT + QUESTION + END);

    const before = editor.value;
    expect(editor.adapter?.removeBlock?.({ page: 'p2', index: 1 })).toBe(true);
    expect(editor.adapter?.removeBlock?.({ page: 'p2', index: 0 })).toBe(true);
    expect(editor.value).toContain('<astl-page id="p2" label="Words"><p></p></astl-page>');
    expect(editor.adapter?.removeBlock?.({ page: 'p2', index: 3 })).toBe(false);
    editor.adapter?.undo?.();
    editor.adapter?.undo?.();
    expect(editor.value).toBe(before);
  });

  it('moves blocks through the adapter within their page only, one undo step each', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const adapter = editor.adapter;
    expect(adapter?.moveBlock?.({ page: 'p1', index: 0 }, 'up')).toBe(false);
    expect(adapter?.moveBlock?.({ page: 'p1', index: 2 }, 'down')).toBe(false);
    expect(adapter?.moveBlock?.({ page: 'nope', index: 0 }, 'down')).toBe(false);
    expect(adapter?.moveBlock?.({ page: 'p1', index: 0 }, 'down')).toBe(true);
    expect(page1(editor)).toBe(QUESTION + GAP_TEXT + END);
    // The cursor goes with the block, which joined the text after the question: one text block, the last.
    expect(adapter?.getCursor?.()).toEqual({ page: 'p1', index: 1 });
    expect(adapter?.moveBlock?.({ page: 'p1', index: 1 }, 'down')).toBe(false);
    expect(adapter?.moveBlock?.({ page: 'p1', index: 1 }, 'up')).toBe(true);
    expect(page1(editor)).toBe(GAP_TEXT + END + QUESTION);
    adapter?.undo?.();
    expect(page1(editor)).toBe(QUESTION + GAP_TEXT + END);
    adapter?.undo?.();
    expect(page1(editor)).toBe(GAP_TEXT + QUESTION + END);
    adapter?.redo?.();
    expect(page1(editor)).toBe(QUESTION + GAP_TEXT + END);
  });

  it("sets a question's points in its head: 1 is the default and leaves no attribute", async () => {
    const { editor } = await mountEditor({ value: DOC });
    /** The unit after the field, which follows the number: "1 pt", "2 pts". */
    const unit = () => text(heads(editor)[1]?.querySelector('.astl-card-points > span'));
    expect(unit()).toBe('pts');
    const field = heads(editor)[1]?.querySelector('input') as HTMLInputElement;
    await userEvent.fill(field, '3.5');
    await userEvent.keyboard('{Enter}');
    await settled(editor);
    expect(editor.value).toContain('<astl-choice id="q1" points="3.5">');
    const again = heads(editor)[1]?.querySelector('input') as HTMLInputElement;
    expect(again.value).toBe('3.5');
    expect(deepActiveElement()).toBe(again);
    await userEvent.fill(again, '1');
    await userEvent.keyboard('{Enter}');
    await settled(editor);
    expect(editor.value).toContain('<astl-choice id="q1">');
    expect(unit()).toBe('pt');
    // Out of range: the field goes back to the points the question has.
    const last = heads(editor)[1]?.querySelector('input') as HTMLInputElement;
    await userEvent.fill(last, '0');
    await userEvent.keyboard('{Enter}');
    expect(last.value).toBe('1');
    expect(editor.value).toContain('<astl-choice id="q1">');
  });

  it('adds a block: an empty paragraph at the end of the page, the cursor in it, and "More" to fill it', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const add = surface(editor)?.querySelectorAll<HTMLButtonElement>('.astl-add-block button')[0];
    await userEvent.click(add as HTMLButtonElement);
    await settled(editor);
    expect(page1(editor)).toBe(`${GAP_TEXT + QUESTION + END}<p></p>`);
    const { toolbar } = kit(editor);
    const more = root(toolbar).querySelector<HTMLElement>('#more') as HTMLElement;
    await waitFor(() => more.matches(':popover-open'));
    expect(deepActiveElement()?.getAttribute('type')).toBe('search');
    // Closed without a choice: the focus is back in the text, in the new paragraph.
    await userEvent.keyboard('{Escape}');
    expect(more.matches(':popover-open')).toBe(false);
    expect(document.activeElement).toBe(surface(editor));
    // After text, the new paragraph is part of that text block.
    expect(editor.adapter?.getCursor?.()).toEqual({ page: 'p1', index: 2 });
    await userEvent.keyboard('More text.');
    expect(page1(editor)).toBe(`${GAP_TEXT + QUESTION + END}<p>More text.</p>`);
    // After a component (page 2 ends with its word bank), it starts a text block of its own.
    const second = surface(editor)?.querySelectorAll<HTMLButtonElement>('.astl-add-block button')[1];
    await userEvent.click(second as HTMLButtonElement);
    await userEvent.keyboard('{Escape}');
    expect(editor.adapter?.getCursor?.()).toEqual({ page: 'p2', index: 2 });
    expect(shown(editor).at(-1)?.[0]).toBe('Block 3 · Text');
  });

  it('marks the block with the cursor, and tells a host which page and block that is', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const moves: unknown[] = [];
    const off = editor.adapter?.onCursorChange?.(() => moves.push(editor.adapter?.getCursor?.()));
    await caretAfter(editor, 'Pick ');
    await settled(editor);
    expect(editor.adapter?.getCursor?.()).toEqual({ page: 'p2', index: 0 });
    expect(moves.at(-1)).toEqual({ page: 'p2', index: 0 });
    const current = [...(surface(editor)?.querySelectorAll('.astl-card-current') ?? [])];
    expect(current).toHaveLength(1);
    expect(text(current[0])).toMatch(/^Pick /);
    await caretAfter(editor, 'The end');
    expect(editor.adapter?.getCursor?.()).toEqual({ page: 'p1', index: 2 });
    off?.();
    const seen = moves.length;
    await caretAfter(editor, 'A cat');
    expect(moves).toHaveLength(seen);
  });
});

describe('cards with issues', () => {
  /** Page 1: a gap without its answer, a question without a correct option, one with every option correct, text. */
  const FAULTY =
    '<astl-doc lang="en"><astl-page id="p1" label="Animals">' +
    '<p>A cat is a <astl-gap id="g1" answer=""></astl-gap>.</p>' +
    '<astl-choice id="q1"><astl-prompt>Which one flies?</astl-prompt>' +
    '<astl-option id="a">an owl</astl-option><astl-option id="b">a mole</astl-option></astl-choice>' +
    '<astl-choice id="q2" multiple=""><astl-prompt>Which are birds?</astl-prompt>' +
    '<astl-option id="a" correct="">an owl</astl-option><astl-option id="b" correct="">a hen</astl-option></astl-choice>' +
    '<p>The end.</p></astl-page></astl-doc>';
  /** Each card's notes, in page order: [severity, the word a screen reader hears first, the sentence]. */
  const notes = (editor: AstlEditor) =>
    [...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-card-notes') ?? [])].map((box) =>
      [...box.querySelectorAll<HTMLElement>('.astl-card-note')].map((note) => [
        note.dataset.severity,
        text(note.querySelector('.astl-vh')),
        text(note.querySelector('.astl-card-note-text')),
      ]),
    );

  it('marks a card with an error or a warning by a dashed border in its colour, and says the issue inside', async () => {
    const { editor, column } = await mountEditor({ value: FAULTY });
    // The sentences of the issues list, without the page: the sheet shows it.
    expect(notes(editor)).toEqual([
      [['error', 'Error', 'Gap 1 has no answer.']],
      [['error', 'Error', 'Question 2 has no correct answer.']],
      [['warning', 'Warning', 'Question 3: every option is marked correct.']],
    ]);
    const danger = computed(column, 'color', 'var(--astl-danger)');
    const warning = computed(column, 'color', 'var(--astl-warning)');
    const border = (el: Element | undefined) => {
      const style = getComputedStyle(el as Element);
      return [style.borderInlineStartStyle, style.borderInlineStartColor];
    };
    expect(border(part(editor, 'A cat'))).toEqual(['dashed', danger]);
    expect(border(heads(editor)[1])).toEqual(['dashed', danger]);
    expect(border(part(editor, 'Which are birds'))).toEqual(['dashed', warning]);
    expect(border(heads(editor)[2])).toEqual(['dashed', warning]);
    expect(border(part(editor, 'The end'))[0]).toBe('solid');
    expect(border(heads(editor)[3])[0]).toBe('solid');
    // With the cursor in it, the card still says its error.
    await caretAfter(editor, 'Which one');
    await settled(editor);
    expect(part(editor, 'Which one').classList.contains('astl-card-current')).toBe(true);
    expect(border(part(editor, 'Which one'))).toEqual(['dashed', danger]);
    // The notes are no part of the source, and hold nothing to tab to.
    expect(editor.value).toBe(FAULTY);
    expect(surface(editor)?.querySelectorAll('.astl-card-notes :is(button, input, [tabindex])')).toHaveLength(
      0,
    );
    await expectNoSeriousViolations(editor);
  });

  it('follows a fix after a pause: the note goes once the question has a correct answer', async () => {
    const { editor } = await mountEditor({ value: FAULTY });
    const owl = surface(editor)?.querySelector<HTMLButtonElement>('.astl-flag') as HTMLButtonElement;
    await userEvent.click(owl);
    await waitFor(() => notes(editor).length === 2);
    expect(notes(editor).map((card) => card.map(([, , sentence]) => sentence))).toEqual([
      ['Gap 1 has no answer.'],
      ['Question 3: every option is marked correct.'],
    ]);
    expect(getComputedStyle(part(editor, 'Which one')).borderInlineStartStyle).toBe('solid');
    await undoKey();
    await waitFor(() => notes(editor).length === 3);
  });

  it('says the issues in Polish too', async () => {
    const { editor } = await mountEditor({
      value: FAULTY.replace('lang="en"', 'lang="pl"'),
      attributes: { locale: 'pl' },
    });
    expect(notes(editor)).toEqual([
      [['error', 'Błąd', 'Luka 1 nie ma odpowiedzi.']],
      [['error', 'Błąd', 'Pytanie 2 nie ma poprawnej odpowiedzi.']],
      [['warning', 'Ostrzeżenie', 'Pytanie 3: wszystkie odpowiedzi są oznaczone jako poprawne.']],
    ]);
  });
});

describe('hooks for a host', () => {
  /** Each documented custom property, with a value no token has. */
  const HOOKS = {
    '--astl-editor-sheet-radius': '3px',
    '--astl-editor-sheet-padding': '5px',
    '--astl-editor-sheet-border': 'rgb(1, 2, 3)',
    '--astl-editor-sheet-focus-ring': '4px dotted rgb(4, 5, 6)',
    '--astl-editor-card-radius': '6px',
    '--astl-editor-card-padding': '7px',
    '--astl-editor-card-current-ring': '2px',
    '--astl-editor-card-current-kicker': 'rgb(7, 8, 9)',
    '--astl-editor-kicker-size': '11px',
    '--astl-editor-chip-background': 'rgb(10, 11, 12)',
    '--astl-editor-chip-border': 'rgb(13, 14, 15)',
    '--astl-editor-chip-ink': 'rgb(16, 17, 18)',
    '--astl-editor-chip-height': '36px',
    '--astl-editor-flag': 'rgb(19, 20, 21)',
    '--astl-editor-option-border': 'rgb(22, 23, 24)',
    '--astl-editor-option-background': 'rgb(25, 26, 27)',
    '--astl-editor-option-gap': '9px',
  };
  /** The styles each hook drives, on the sheet, block 2's card (the question, with the cursor), a chip, the options. */
  const styles = (editor: AstlEditor) => {
    const sheet = getComputedStyle(surface(editor) as HTMLElement);
    const head = heads(editor)[1] as HTMLElement;
    const card = getComputedStyle(head);
    const question = getComputedStyle(part(editor, 'Which one'));
    const kicker = getComputedStyle(head.querySelector('.astl-card-title') as HTMLElement);
    const other = getComputedStyle(heads(editor)[0]?.querySelector('.astl-card-title') as HTMLElement);
    const page = getComputedStyle(editor.querySelector('.astl-page-number') as HTMLElement);
    const chip = getComputedStyle(surface(editor)?.querySelector('span.astl-chip') as HTMLElement);
    const [owl, mole] = [
      ...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-child.astl-flaggable') ?? []),
    ];
    const set = getComputedStyle(owl?.querySelector('.astl-flag .astl-icon') as Element);
    const option = getComputedStyle(mole as HTMLElement);
    return {
      sheet: [sheet.borderStartStartRadius, sheet.paddingInlineStart, sheet.borderBlockStartColor],
      card: [card.borderStartStartRadius, card.paddingInlineStart, question.paddingInlineStart],
      ring: question.boxShadow,
      kicker: [kicker.color, other.color, kicker.fontSize, page.fontSize],
      chip: [chip.backgroundColor, chip.borderBlockStartColor, chip.color, chip.minBlockSize],
      flag: [set.backgroundColor, set.borderBlockStartColor],
      option: [
        option.boxShadow,
        option.backgroundColor,
        getComputedStyle(owl as HTMLElement).backgroundColor,
        option.marginBlockStart,
      ],
    };
  };

  it('keep the defaults without them, and draw the sheet, the cards, the chips and the options with them', async () => {
    const { editor, column } = await mountEditor({ value: DOC });
    await caretAfter(editor, 'Which one');
    await settled(editor);
    const token = (property: string, value: string) => computed(column, property, value);
    const muted = token('color', 'var(--astl-ink-muted)');
    const small = token('font-size', 'var(--astl-size-small)');
    const success = token('color', 'var(--astl-success)');
    const successSoft = token('color', 'var(--astl-success-soft)');
    expect(styles(editor)).toEqual({
      sheet: [
        token('border-start-start-radius', 'var(--astl-radius-l)'),
        token('padding-inline-start', 'var(--astl-space-4)'),
        token('color', 'var(--astl-outline)'),
      ],
      card: [
        token('border-start-start-radius', 'var(--astl-radius-l)'),
        token('padding-inline-start', 'var(--astl-space-3)'),
        token('padding-inline-start', 'var(--astl-space-3)'),
      ],
      // No ring: its width is 0.
      ring: expect.not.stringMatching(/[1-9]px/),
      kicker: [muted, muted, small, small],
      chip: [
        token('color', 'var(--astl-accent-soft)'),
        token('color', 'var(--astl-accent)'),
        token('color', 'var(--astl-ink)'),
        '0px',
      ],
      flag: [success, success],
      option: [expect.stringContaining('rgba(0, 0, 0, 0)'), 'rgba(0, 0, 0, 0)', successSoft, '0px'],
    });
    for (const [name, value] of Object.entries(HOOKS)) editor.style.setProperty(name, value);
    expect(styles(editor)).toEqual({
      sheet: ['3px', '5px', 'rgb(1, 2, 3)'],
      card: ['6px', '7px', '7px'],
      ring: expect.stringMatching(/2px 0px 0px 0px inset.*-2px 0px 0px 0px inset/),
      kicker: ['rgb(7, 8, 9)', muted, '11px', '11px'],
      chip: ['rgb(10, 11, 12)', 'rgb(13, 14, 15)', 'rgb(16, 17, 18)', '36px'],
      flag: ['rgb(19, 20, 21)', 'rgb(19, 20, 21)'],
      option: [expect.stringContaining('rgb(22, 23, 24)'), 'rgb(25, 26, 27)', successSoft, '9px'],
    });
    // The sheet's focus ring, from the keyboard: the host's own.
    const start = document.createElement('button');
    start.textContent = 'Start';
    column.before(start);
    start.focus();
    await userEvent.tab();
    await userEvent.tab();
    expect(document.activeElement).toBe(surface(editor));
    const ring = getComputedStyle(surface(editor) as HTMLElement);
    expect([ring.outlineStyle, ring.outlineWidth, ring.outlineColor]).toEqual([
      'dotted',
      '4px',
      'rgb(4, 5, 6)',
    ]);
  });
});

describe('chips', () => {
  it('show the answer with an icon and the count of other accepted answers; no answer is said in words', async () => {
    const { editor } = await mountEditor({ value: DOC });
    // The chips of components in text (a block's text children are lines of their own).
    const chips = [...(surface(editor)?.querySelectorAll<HTMLElement>('span.astl-chip') ?? [])];
    expect(
      chips.map((chip) => [
        text(chip.querySelector('.astl-chip-answer')),
        text(chip.querySelector('.astl-chip-more')) || null,
      ]),
    ).toEqual([
      ['mammal', '+2'],
      ['cat', null],
      ['Friday', null],
      ['No answer', null],
    ]);
    expect(chips.map((chip) => chip.title)).toEqual([
      'Gap: mammal',
      expect.stringMatching(/: cat$/),
      expect.stringMatching(/: Friday$/),
      'Gap: No answer',
    ]);
    for (const chip of chips) expect(chip.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    // Empty is not told by colour alone: the words, a warning icon and a dashed border.
    const [full, , , empty] = chips as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
    expect(empty.hasAttribute('data-empty')).toBe(true);
    expect(getComputedStyle(empty).borderBlockStartStyle).toBe('dashed');
    expect(getComputedStyle(full).borderBlockStartStyle).toBe('solid');
  });

  it('follow an answer set in the inspector, and a word of the bank renamed there', async () => {
    const { editor } = await mountEditor({ value: DOC });
    editor.adapter?.replaceElement(
      'g2',
      '<astl-gap id="g2" answer="lion"><astl-alt>a lion</astl-alt></astl-gap>',
    );
    editor.adapter?.replaceElement(
      'days',
      '<astl-word-bank id="days"><astl-word id="mon">Monday</astl-word><astl-word id="fri">Fri.</astl-word></astl-word-bank>',
    );
    await settled(editor);
    const chips = [...(surface(editor)?.querySelectorAll<HTMLElement>('span.astl-chip') ?? [])];
    expect(chips.map((chip) => text(chip))).toEqual(['mammal+2', 'cat', 'Fri.', 'lion+1']);
    expect(chips[3]?.hasAttribute('data-empty')).toBe(false);
  });
});

describe('correct markers and "Add option"', () => {
  const markers = (editor: AstlEditor) =>
    [...(surface(editor)?.querySelectorAll<HTMLButtonElement>('.astl-flag') ?? [])].map((m) => [
      m.ariaLabel,
      m.getAttribute('aria-pressed'),
    ]);

  it('marks an option correct by pointer and by key, each one undo step', async () => {
    const { editor } = await mountEditor({ value: DOC });
    // Every child a type flags gets one, named by the field: the question's options, the bank's words.
    expect(markers(editor)).toEqual([
      ['Correct answers: an owl', 'true'],
      ['Correct answers: a mole', 'false'],
      ['Distractors: Monday', 'false'],
      ['Distractors: Friday', 'false'],
    ]);
    const [owl, mole] = [...(surface(editor)?.querySelectorAll<HTMLButtonElement>('.astl-flag') ?? [])];
    await userEvent.click(mole as HTMLButtonElement);
    await settled(editor);
    expect(editor.value).toContain('<astl-option id="b" correct="">a mole</astl-option>');
    expect(mole?.closest('.astl-child')?.hasAttribute('data-flagged')).toBe(true);
    (owl as HTMLButtonElement).focus();
    await userEvent.keyboard(' ');
    await settled(editor);
    expect(editor.value).toContain('<astl-option id="a">an owl</astl-option>');
    expect(markers(editor).slice(0, 2)).toEqual([
      ['Correct answers: an owl', 'false'],
      ['Correct answers: a mole', 'true'],
    ]);
    await undoKey();
    expect(editor.value).toContain('<astl-option id="a" correct="">an owl</astl-option>');
    expect(editor.value).toContain('<astl-option id="b" correct="">a mole</astl-option>');
  });

  it('adds an option after the last one, the cursor in it to type', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const add = [...(surface(editor)?.querySelectorAll<HTMLButtonElement>('.astl-block-add button') ?? [])];
    // The question's, and the word bank's (a word is an option for the gaps).
    expect(add.map((b) => text(b))).toEqual(['Add option', 'Add option']);
    await userEvent.click(add[0] as HTMLButtonElement);
    await userEvent.keyboard('a bat');
    await settled(editor);
    expect(editor.value).toMatch(
      /<astl-option id="b">a mole<\/astl-option><astl-option id="[\w-]+">a bat<\/astl-option><\/astl-choice>/,
    );
    expect(markers(editor)[2]).toEqual(['Correct answers: a bat', 'false']);
    expect(editor.adapter?.getSelection()).toEqual({ id: 'q1', tag: 'astl-choice' });
  });
});

describe('the adapter behind the toolbar', () => {
  it('toggles marks on the selection, each one undo step, the state following the cursor', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const adapter = editor.adapter;
    selectText(editor, 'The end');
    expect(adapter?.formatState?.()).toMatchObject({
      active: ['paragraph'],
      href: null,
      undo: false,
      redo: false,
    });
    expect(adapter?.formatState?.().enabled).toEqual([
      'bold',
      'italic',
      'underline',
      'link',
      'paragraph',
      'heading',
      'subheading',
      'bulleted',
      'numbered',
    ]);
    expect(adapter?.format?.('bold')).toBe(true);
    expect(adapter?.format?.('italic')).toBe(true);
    expect(page1(editor)).toContain('<p><strong><em>The end</em></strong>.</p>');
    expect(adapter?.formatState?.().active).toEqual(['bold', 'italic', 'paragraph']);
    expect(adapter?.formatState?.().undo).toBe(true);
    adapter?.undo?.();
    expect(page1(editor)).toContain('<p><strong>The end</strong>.</p>');
    expect(adapter?.formatState?.().redo).toBe(true);
    adapter?.format?.('bold');
    expect(page1(editor)).toContain(END);
    expect(adapter?.formatState?.().active).toEqual(['paragraph']);
  });

  it('sets text styles and lists, and links the selection with an address, then removes the link', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const adapter = editor.adapter;
    selectText(editor, 'The end');
    adapter?.format?.('heading');
    expect(page1(editor)).toContain('<h3>The end.</h3>');
    expect(adapter?.formatState?.().active).toEqual(['heading']);
    adapter?.format?.('subheading');
    expect(page1(editor)).toContain('<h4>The end.</h4>');
    // The same style again: back to a paragraph.
    adapter?.format?.('subheading');
    expect(page1(editor)).toContain(END);
    adapter?.format?.('bulleted');
    expect(page1(editor)).toContain('<ul><li><p>The end.</p></li></ul>');
    expect(adapter?.formatState?.().active).toEqual(['paragraph', 'bulleted']);
    adapter?.format?.('numbered');
    expect(page1(editor)).toContain('<ol><li><p>The end.</p></li></ol>');
    adapter?.format?.('numbered');
    expect(page1(editor)).toContain(END);
    selectText(editor, 'end');
    adapter?.format?.('link', 'https://example.org/end');
    expect(page1(editor)).toContain('<p>The <a href="https://example.org/end">end</a>.</p>');
    expect(adapter?.formatState?.()).toMatchObject({ href: 'https://example.org/end' });
    expect(adapter?.formatState?.().active).toContain('link');
    adapter?.format?.('link');
    expect(page1(editor)).toContain(END);
  });

  it("offers marks only in a component's text, and nothing on a selected component", async () => {
    const { editor } = await mountEditor({ value: DOC });
    const adapter = editor.adapter;
    selectText(editor, 'owl');
    expect(adapter?.formatState?.()).toMatchObject({
      active: [],
      enabled: ['bold', 'italic', 'underline', 'link'],
    });
    expect(adapter?.format?.('heading')).toBe(false);
    adapter?.select('g1');
    expect(adapter?.formatState?.()).toMatchObject({ active: [], enabled: [] });
    expect(adapter?.format?.('bold')).toBe(false);
  });

  it('gives the selected text when it is plain text in one block; a gap from it takes it as its answer', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const adapter = editor.adapter;
    selectText(editor, 'end');
    expect(adapter?.selectedText?.()).toBe('end');
    selectText(editor, 'A cat', 'end');
    expect(adapter?.selectedText?.()).toBe('');
    selectText(editor, 'is a', '.');
    expect(adapter?.selectedText?.()).toBe('');
    // The toolbar's gap on a selected word: the word becomes the gap and its answer; the cursor goes on after it.
    selectText(editor, 'end');
    kit(editor).menu.insert('astl-gap');
    expect(page1(editor)).toContain('<p>The <astl-gap id="gap-1" answer="end"></astl-gap>.</p>');
    await userEvent.keyboard('!');
    expect(page1(editor)).toContain('<astl-gap id="gap-1" answer="end"></astl-gap>!.</p>');
  });

  it('puts a block snippet after the block of the cursor, or in the place of an empty paragraph', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const adapter = editor.adapter;
    await caretAfter(editor, 'A cat');
    adapter?.insert('<p>New.</p>');
    expect(page1(editor)).toBe(`${GAP_TEXT}<p>New.</p>${QUESTION}${END}`);
    adapter?.insert('<p></p>');
    expect(page1(editor)).toBe(`${GAP_TEXT}<p>New.</p><p></p>${QUESTION}${END}`);
    adapter?.insert('<p>Instead.</p>');
    expect(page1(editor)).toBe(`${GAP_TEXT}<p>New.</p><p>Instead.</p>${QUESTION}${END}`);
    // A gap selected, as after its insert: a block goes after its paragraph, never into its text.
    adapter?.select('g1');
    adapter?.insert('<p>After the gap.</p>');
    expect(page1(editor)).toBe(`${GAP_TEXT}<p>After the gap.</p><p>New.</p><p>Instead.</p>${QUESTION}${END}`);
  });
});
