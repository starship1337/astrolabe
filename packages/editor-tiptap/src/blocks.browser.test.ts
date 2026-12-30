/**
 * Blocks in `<astl-editor>` (TipTap), as an author meets them: each page one flowing text in which every block
 * component is framed, a label tab at the frame's top start giving its type, how many items it holds and its points;
 * the frame with the cursor in the accent, a frame with issues dashed in their colour and saying them; chips that show
 * a component's answer; correct markers and "Add option" on a question's options. Then the adapter's capabilities
 * behind the toolbar and the inspector: moving and deleting blocks, formats and their state, history, the cursor's
 * block, the selected text.
 */
import { THEMES } from '@astl/tokens';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectTargets, root, text, waitFor } from '../../editor/src/testing/kit.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import { caretAfter, caretBefore, kit, mountEditor, selectText, settled, surface } from './testing/editor.js';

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

const tabs = (editor: AstlEditor) => [
  ...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-frame-tab') ?? []),
];
/** What each tab says: its type, then its summary (items, points). */
const shown = (editor: AstlEditor) =>
  tabs(editor).map((tab) => [
    text(tab.querySelector('.astl-frame-type')),
    [...tab.querySelectorAll('.astl-frame-meta')].map((meta) => text(meta)),
  ]);
/** What `value` computes to for `property` in the editor's column (its theme's tokens), read from a probe. */
const computed = (column: HTMLElement, property: string, value: string) => {
  const probe = column.appendChild(document.createElement('div'));
  probe.style.setProperty(property, value);
  const out = getComputedStyle(probe).getPropertyValue(property);
  probe.remove();
  return out;
};
/** The framed block component whose text holds `needle`. */
const frame = (editor: AstlEditor, needle: string) =>
  [...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-frame') ?? [])].find((p) =>
    text(p).includes(needle),
  ) as HTMLElement;
const undoKey = () => userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');
/** The editor's notice line (its one live region), or null while it has nothing to say. */
const status = (editor: AstlEditor) => {
  const line = root(editor).querySelector('[role="status"]');
  return line === null || line.classList.contains('idle') ? null : text(line);
};

describe('frames', () => {
  it('frame each block component under a tab: type, items and points, never an id; text runs stay unframed', async () => {
    const { editor } = await mountEditor({ value: DOC });
    expect(shown(editor)).toEqual([
      ['Closed question', ['2 items', '2 pts']],
      ['Word bank', ['2 items']],
    ]);
    // Each tab in the row before its frame, with its type's icon; the text around stays a plain paragraph.
    expect(
      tabs(editor).map((tab) => tab.parentElement?.nextElementSibling?.classList.contains('astl-frame')),
    ).toEqual([true, true]);
    expect(tabs(editor).every((tab) => tab.querySelector('svg.astl-icon') !== null)).toBe(true);
    expect(surface(editor)?.querySelectorAll('.astl-frame')).toHaveLength(2);
    expect(surface(editor)?.querySelectorAll('p.astl-frame')).toHaveLength(0);
    expect(text(surface(editor)).match(/\b(g1|q1|s1|d1|g2|days)\b/)).toBeNull();
    // No card heads, block buttons or "Add block": moving and deleting are the inspector's.
    expect(surface(editor)?.querySelectorAll('.astl-frame-tab :is(button, input)')).toHaveLength(0);
    expect(text(surface(editor))).not.toMatch(/Add block|Block \d/);
    // Pages stay stacked, each its own text.
    expect(surface(editor)?.querySelectorAll('.astl-page')).toHaveLength(2);
    // The tabs are no part of the source.
    expect(editor.value).toBe(DOC);
  });

  it('select the component at a press on its tab: the cursor goes in it, or it is selected whole, and the page has the focus', async () => {
    const value = DOC.replace(
      END,
      `${END}<astl-crossword id="x1"><astl-crossword-word id="w1" answer="cat" row="1" column="1" direction="across">Purrs</astl-crossword-word></astl-crossword>`,
    );
    const { editor } = await mountEditor({ value });
    const names = shown(editor).map(([type]) => type);
    expect(names).toEqual(['Closed question', 'Crossword', 'Word bank']);
    const press = async (type: string) => {
      const tab = tabs(editor)[names.indexOf(type)] as HTMLElement;
      expect(getComputedStyle(tab).cursor).toBe('pointer');
      await userEvent.click(tab.querySelector('.astl-frame-type') as HTMLElement);
      await settled(editor);
      return editor.adapter?.getSelection();
    };
    await caretAfter(editor, 'The end');
    expect(editor.adapter?.getSelection()).toBeNull();
    expect(await press('Closed question')).toEqual({ id: 'q1', tag: 'astl-choice' });
    expect(tabs(editor)[0]?.classList.contains('astl-frame-current')).toBe(true);
    // The cursor stands where one types: at the start of the question.
    expect(deepActiveElement()?.closest('.ProseMirror')).not.toBeNull();
    await userEvent.keyboard('So: ');
    expect(editor.value).toContain('<astl-prompt>So: Which one flies?</astl-prompt>');
    expect(await press('Crossword')).toEqual({ id: 'x1', tag: 'astl-crossword' });
    expect(await press('Word bank')).toEqual({ id: 'days', tag: 'astl-word-bank' });
  });

  it('say it in Polish too, with Polish plurals', async () => {
    const { editor } = await mountEditor({
      value: DOC.replace('lang="en"', 'lang="pl"'),
      attributes: { locale: 'pl' },
    });
    expect(shown(editor)).toEqual([
      ['Pytanie zamknięte', ['2 elementy', '2 pkt']],
      ['Bank słów', ['2 elementy']],
    ]);
    const items = (n: number) => editor.authoring.t('astl.editor', 'surface.items', { n });
    expect([1, 5, 22, 1.5].map(items)).toEqual(['1 element', '5 elementów', '22 elementy', '1,5 elementu']);
  });

  it.each(THEMES)('keep 44px targets and pass axe in the %s theme', async (theme) => {
    const { editor } = await mountEditor({ value: DOC, theme, width: 390 });
    expectTargets(surface(editor) as HTMLElement, `surface ${theme}`, { buttons: 24, fields: 24 });
    await expectNoSeriousViolations(editor);
  });

  it('mark the one with the cursor: its frame in the accent, its tab filled', async () => {
    const { editor, column } = await mountEditor({ value: DOC });
    const accent = computed(column, 'color', 'var(--astl-accent)');
    const line = computed(column, 'color', 'var(--astl-line)');
    await caretAfter(editor, 'Which one');
    await settled(editor);
    expect(surface(editor)?.querySelectorAll('.astl-frame-current')).toHaveLength(2);
    const question = frame(editor, 'Which one');
    expect(question.classList.contains('astl-frame-current')).toBe(true);
    expect(getComputedStyle(question).borderInlineStartColor).toBe(accent);
    const [tab, other] = tabs(editor);
    expect(getComputedStyle(tab as HTMLElement).backgroundColor).toBe(accent);
    expect(getComputedStyle(tab as HTMLElement).color).toBe(
      computed(column, 'color', 'var(--astl-on-accent)'),
    );
    expect(getComputedStyle(other as HTMLElement).backgroundColor).not.toBe(accent);
    expect(getComputedStyle(frame(editor, 'Monday')).borderInlineStartColor).toBe(line);
    // In text, no frame is current.
    await caretAfter(editor, 'The end');
    await settled(editor);
    expect(surface(editor)?.querySelectorAll('.astl-frame-current')).toHaveLength(0);
  });

  it('tell a host which page and block has the cursor', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const moves: unknown[] = [];
    const off = editor.adapter?.onCursorChange?.(() => moves.push(editor.adapter?.getCursor?.()));
    await caretAfter(editor, 'Pick ');
    await settled(editor);
    expect(editor.adapter?.getCursor?.()).toEqual({ page: 'p2', index: 0 });
    expect(moves.at(-1)).toEqual({ page: 'p2', index: 0 });
    await caretAfter(editor, 'The end');
    expect(editor.adapter?.getCursor?.()).toEqual({ page: 'p1', index: 2 });
    off?.();
    const seen = moves.length;
    await caretAfter(editor, 'A cat');
    expect(moves).toHaveLength(seen);
  });
});

describe('moving and deleting blocks', () => {
  it("are the inspector's, in its head for the component with the cursor: one undo step each, said once", async () => {
    const { editor } = await mountEditor({ value: DOC });
    const { inspector } = kit(editor);
    const actions = () => root(inspector).querySelector('[part="actions"]');
    const action = (name: string) =>
      root(inspector).querySelector<HTMLButtonElement>(`[data-action="${name}"]`) as HTMLButtonElement;
    await caretAfter(editor, 'Which one');
    await settled(editor);
    expect(text(root(inspector).querySelector('[part~="head"] h2'))).toBe('Closed question');
    expect(
      [...(actions()?.querySelectorAll('button') ?? [])].map((b) => [
        b.getAttribute('aria-label'),
        b.title,
        text(b),
        b.getAttribute('aria-disabled'),
      ]),
    ).toEqual([
      ['Move up', 'Move up', '', null],
      ['Move down', 'Move down', '', null],
      ['Delete', 'Delete', '', null],
    ]);
    await userEvent.click(action('moveDown'));
    await settled(editor);
    expect(page1(editor)).toBe(GAP_TEXT + END + QUESTION);
    expect(status(editor)).toBe('Block moved down, now block 2');
    // Last on its page now: "Move down" is unavailable, and keeps the focus.
    expect(action('moveDown').getAttribute('aria-disabled')).toBe('true');
    expect(deepActiveElement()).toBe(action('moveDown'));
    action('moveDown').click();
    expect(page1(editor)).toBe(GAP_TEXT + END + QUESTION);
    expect(editor.adapter?.undo?.()).toBe(true);
    expect(page1(editor)).toBe(GAP_TEXT + QUESTION + END);
    await caretAfter(editor, 'Which one');
    await settled(editor);
    await userEvent.click(action('delete'));
    await settled(editor);
    expect(page1(editor)).toBe(GAP_TEXT + END);
    expect(status(editor)).toBe('Block 2 deleted');
    // The focus goes back to the text, where the undo key brings the block back.
    expect(document.activeElement).toBe(surface(editor));
    await undoKey();
    await settled(editor);
    expect(page1(editor)).toBe(GAP_TEXT + QUESTION + END);
    // In text there is no component to move: no actions.
    selectText(editor, 'The end');
    await settled(editor);
    expect(actions()).toBeNull();
  });

  it('name them in Polish too, and hide each one the adapter cannot do', async () => {
    const { editor } = await mountEditor({
      value: DOC.replace('lang="en"', 'lang="pl"'),
      attributes: { locale: 'pl' },
    });
    const { inspector } = kit(editor);
    await caretAfter(editor, 'Which one');
    await settled(editor);
    const names = () =>
      [...root(inspector).querySelectorAll('[part="actions"] button')].map((b) =>
        b.getAttribute('aria-label'),
      );
    expect(names()).toEqual(['Przenieś wyżej', 'Przenieś niżej', 'Usuń']);
    const { moveBlock: _, ...rest } = editor.adapter as NonNullable<AstlEditor['adapter']>;
    inspector.adapter = rest;
    await settled(editor);
    expect(names()).toEqual(['Usuń']);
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

  it('deletes a block through the adapter, one undo step; the only block of a page leaves an empty paragraph', async () => {
    const { editor } = await mountEditor({ value: DOC });
    expect(editor.adapter?.removeBlock?.({ page: 'p1', index: 1 })).toBe(true);
    await settled(editor);
    expect(page1(editor)).toBe(GAP_TEXT + END);
    expect(editor.adapter?.undo?.()).toBe(true);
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
});

describe('frames with issues', () => {
  /** Page 1: a gap without its answer, a question without a correct option, one with every option correct, text. */
  const FAULTY =
    '<astl-doc lang="en"><astl-page id="p1" label="Animals">' +
    '<p>A cat is a <astl-gap id="g1" answer=""></astl-gap>.</p>' +
    '<astl-choice id="q1"><astl-prompt>Which one flies?</astl-prompt>' +
    '<astl-option id="a">an owl</astl-option><astl-option id="b">a mole</astl-option></astl-choice>' +
    '<astl-choice id="q2" multiple=""><astl-prompt>Which are birds?</astl-prompt>' +
    '<astl-option id="a" correct="">an owl</astl-option><astl-option id="b" correct="">a hen</astl-option></astl-choice>' +
    '<p>The end.</p></astl-page></astl-doc>';
  /** Each frame's notes, in page order: [severity, the word a screen reader hears first, the sentence]. */
  const notes = (editor: AstlEditor) =>
    [...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-frame-notes') ?? [])].map((box) =>
      [...box.querySelectorAll<HTMLElement>('.astl-frame-note')].map((note) => [
        note.dataset.severity,
        text(note.querySelector('.astl-vh')),
        text(note.querySelector('.astl-frame-note-text')),
      ]),
    );

  it('dash the frame of an element with an error or a warning in its colour, and say the issue inside', async () => {
    const { editor, column } = await mountEditor({ value: FAULTY });
    // The sentences of the issues list, without the page: the sheet shows it. Text runs have no frame to mark.
    expect(notes(editor)).toEqual([
      [['error', 'Error', 'Question 2 has no correct answer.']],
      [['warning', 'Warning', 'Question 3: every option is marked correct.']],
    ]);
    const danger = computed(column, 'color', 'var(--astl-danger)');
    const warning = computed(column, 'color', 'var(--astl-warning)');
    const border = (el: Element | undefined) => {
      const style = getComputedStyle(el as Element);
      return [style.borderInlineStartStyle, style.borderInlineStartColor];
    };
    expect(border(frame(editor, 'Which one'))).toEqual(['dashed', danger]);
    expect(border(frame(editor, 'Which are birds'))).toEqual(['dashed', warning]);
    // The notes sit inside the frame's border, under its tab, which takes the frame's colour and line too.
    const box = surface(editor)?.querySelector('.astl-frame-notes') as HTMLElement;
    expect(border(box)).toEqual(['dashed', danger]);
    const tab = box.previousElementSibling?.querySelector(':scope > .astl-frame-tab') as HTMLElement;
    expect(tab).not.toBeNull();
    expect(border(tab)).toEqual(['dashed', danger]);
    // With the cursor in it, the frame still says its error.
    await caretAfter(editor, 'Which one');
    await settled(editor);
    expect(frame(editor, 'Which one').classList.contains('astl-frame-current')).toBe(true);
    expect(border(frame(editor, 'Which one'))).toEqual(['dashed', danger]);
    // The notes are no part of the source, and hold nothing to tab to.
    expect(editor.value).toBe(FAULTY);
    expect(
      surface(editor)?.querySelectorAll('.astl-frame-notes :is(button, input, [tabindex])'),
    ).toHaveLength(0);
    await expectNoSeriousViolations(editor);
  });

  it('follow a fix after a pause: the note goes once the question has a correct answer', async () => {
    const { editor } = await mountEditor({ value: FAULTY });
    const owl = surface(editor)?.querySelector<HTMLButtonElement>('.astl-flag') as HTMLButtonElement;
    await userEvent.click(owl);
    await waitFor(() => notes(editor).length === 1);
    expect(notes(editor).map((list) => list.map(([, , sentence]) => sentence))).toEqual([
      ['Question 3: every option is marked correct.'],
    ]);
    expect(getComputedStyle(frame(editor, 'Which one')).borderInlineStartStyle).toBe('solid');
    await undoKey();
    await waitFor(() => notes(editor).length === 2);
  });

  it('say the issues in Polish too', async () => {
    const { editor } = await mountEditor({
      value: FAULTY.replace('lang="en"', 'lang="pl"'),
      attributes: { locale: 'pl' },
    });
    expect(notes(editor)).toEqual([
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
    '--astl-editor-frame-radius': '6px',
    '--astl-editor-frame-padding': '7px',
    '--astl-editor-frame-current-ring': '2px',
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
  /** The styles each hook drives, on the sheet, the question's frame (with the cursor), a chip, the options. */
  const styles = (editor: AstlEditor) => {
    const sheet = getComputedStyle(surface(editor) as HTMLElement);
    const question = getComputedStyle(frame(editor, 'Which one'));
    const kicker = getComputedStyle(tabs(editor)[0] as HTMLElement);
    const page = getComputedStyle(editor.querySelector('.astl-page-number') as HTMLElement);
    const chip = getComputedStyle(surface(editor)?.querySelector('span.astl-chip') as HTMLElement);
    const [owl, mole] = [
      ...(surface(editor)?.querySelectorAll<HTMLElement>('.astl-child.astl-flaggable') ?? []),
    ];
    const set = getComputedStyle(owl?.querySelector('.astl-flag .astl-icon') as Element);
    const option = getComputedStyle(mole as HTMLElement);
    return {
      sheet: [sheet.borderStartStartRadius, sheet.paddingInlineStart, sheet.borderBlockStartColor],
      frame: [question.borderEndEndRadius, question.paddingInlineStart],
      ring: question.boxShadow,
      kicker: [kicker.fontSize, page.fontSize],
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

  it('keep the defaults without them, and draw the sheet, the frames, the chips and the options with them', async () => {
    const { editor, column } = await mountEditor({ value: DOC });
    await caretAfter(editor, 'Which one');
    await settled(editor);
    const token = (property: string, value: string) => computed(column, property, value);
    const small = token('font-size', 'var(--astl-size-small)');
    const success = token('color', 'var(--astl-success)');
    const successSoft = token('color', 'var(--astl-success-soft)');
    expect(styles(editor)).toEqual({
      sheet: [
        token('border-start-start-radius', 'var(--astl-radius-l)'),
        token('padding-inline-start', 'var(--astl-space-4)'),
        token('color', 'var(--astl-outline)'),
      ],
      frame: [
        token('border-end-end-radius', 'var(--astl-radius-m)'),
        token('padding-inline-start', 'var(--astl-space-3)'),
      ],
      // No ring: its width is 0.
      ring: expect.not.stringMatching(/[1-9]px/),
      kicker: [small, small],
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
      frame: ['6px', '7px'],
      ring: expect.stringMatching(/0px 0px 0px 2px inset/),
      kicker: ['11px', '11px'],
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

  it('selected, show it inside their box: nothing covers the words beside them, an answered chip is filled', async () => {
    const { editor } = await mountEditor({ value: DOC });
    const chips = [...(surface(editor)?.querySelectorAll<HTMLElement>('span.astl-chip') ?? [])];
    const [full, , , empty] = chips as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
    /** The box of one character of a text node. */
    const glyph = (node: Text, at: number) => {
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + 1);
      return range.getBoundingClientRect();
    };
    for (const chip of [full, empty]) {
      const unselected = getComputedStyle(chip).backgroundColor;
      await userEvent.click(chip);
      await waitFor(() => chip.classList.contains('ProseMirror-selectednode'));
      const style = getComputedStyle(chip);
      // The ring: solid, and none of it past the chip's own box.
      expect(style.outlineStyle).toBe('solid');
      const reach = Math.max(
        0,
        Number.parseFloat(style.outlineWidth) + Number.parseFloat(style.outlineOffset),
      );
      const box = chip.getBoundingClientRect();
      // The last letter before the chip ("a" of "a ", "e" of "write ") and the full stop after it.
      const before = chip.previousSibling as Text;
      const after = chip.nextSibling as Text;
      expect(glyph(before, before.data.trimEnd().length - 1).right).toBeLessThanOrEqual(box.left - reach);
      expect(glyph(after, 0).left).toBeGreaterThanOrEqual(box.right + reach);
      if (chip === full) expect(style.backgroundColor).not.toBe(unselected);
      else expect(style.backgroundColor).toBe(unselected);
    }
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

describe('a prompt', () => {
  const PROMPTLESS =
    '<astl-doc lang="en"><astl-choice id="q1"><astl-option id="a" correct="">an owl</astl-option>' +
    '<astl-option id="b">a mole</astl-option></astl-choice></astl-doc>';
  const addPrompt = (editor: AstlEditor) =>
    [...(surface(editor)?.querySelectorAll<HTMLButtonElement>('.astl-block-add button') ?? [])].find(
      (b) => text(b) === 'Add prompt',
    );

  it('comes to a question without one from "Add prompt", the cursor in it; the button goes while it is there', async () => {
    const { editor } = await mountEditor({ value: PROMPTLESS });
    const add = addPrompt(editor);
    expect(add?.checkVisibility()).toBe(true);
    await userEvent.click(add as HTMLButtonElement);
    await userEvent.keyboard('Which one flies?');
    await settled(editor);
    expect(editor.value).toContain(
      '<astl-choice id="q1"><astl-prompt>Which one flies?</astl-prompt><astl-option id="a" correct="">',
    );
    expect(addPrompt(editor)?.hidden).toBe(true);
    expect(addPrompt(editor)?.checkVisibility()).toBe(false);
    await undoKey();
    await undoKey();
    expect(editor.value).toBe(PROMPTLESS);
  });

  it('goes with Backspace once empty, as with Delete, the cursor at the first option', async () => {
    for (const key of ['{Backspace}', '{Delete}']) {
      const { editor } = await mountEditor({
        value: PROMPTLESS.replace(
          '<astl-option id="a"',
          '<astl-prompt>Pick</astl-prompt><astl-option id="a"',
        ),
      });
      await caretAfter(editor, 'Pick');
      await userEvent.keyboard('{Backspace}{Backspace}{Backspace}{Backspace}');
      expect(editor.value, key).toContain('<astl-prompt></astl-prompt>');
      await userEvent.keyboard(key);
      await settled(editor);
      expect(editor.value, key).toBe(PROMPTLESS);
      await userEvent.keyboard('A ');
      expect(editor.value, key).toContain('<astl-option id="a" correct="">A an owl</astl-option>');
      document.body.replaceChildren();
    }
  });
});

describe('select all', () => {
  /** The surface's selection: the text it holds, and whether it is the whole document. */
  const selected = (editor: AstlEditor) => {
    const { state } = (surface(editor) as HTMLElement & { editor: { state: EditorStateLike } }).editor;
    const { from, to } = state.selection;
    return { text: state.doc.textBetween(from, to, ' '), all: from === 0 && to === state.doc.content.size };
  };
  interface EditorStateLike {
    readonly selection: { readonly from: number; readonly to: number };
    readonly doc: {
      readonly content: { readonly size: number };
      textBetween(a: number, b: number, s: string): string;
    };
  }
  const selectAll = () => userEvent.keyboard('{ControlOrMeta>}a{/ControlOrMeta}');

  it('in a prompt or an option selects the field first, the whole exercise on a second press', async () => {
    const { editor } = await mountEditor({ value: DOC });
    for (const [needle, field] of [
      ['Which one', 'Which one flies?'],
      ['an o', 'an owl'],
    ] as const) {
      await caretAfter(editor, needle);
      await selectAll();
      expect(selected(editor), needle).toEqual({ text: field, all: false });
      await selectAll();
      expect(selected(editor).all, needle).toBe(true);
    }
    // Backspace after one press empties the field only.
    await caretAfter(editor, 'Which one');
    await selectAll();
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(editor.value).toContain(
      '<astl-prompt></astl-prompt><astl-option id="a" correct="">an owl</astl-option>',
    );
    expect(editor.value).toContain('A cat is a ');
  });

  it('in an empty field takes two presses too', async () => {
    const { editor } = await mountEditor({ value: DOC.replace('Which one flies?', '') });
    await caretAfter(editor, 'an owl');
    // Into the empty prompt, from the option's start.
    await caretBefore(editor, 'an owl');
    await userEvent.keyboard('{ArrowUp}');
    await selectAll();
    expect(selected(editor)).toEqual({ text: '', all: false });
    await selectAll();
    expect(selected(editor).all).toBe(true);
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
    const add = [
      ...(surface(editor)?.querySelectorAll<HTMLButtonElement>('.astl-block-add button') ?? []),
    ].filter((b) => !b.hidden);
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

describe('what only the attributes say', () => {
  const SUM =
    '<astl-doc lang="pl"><astl-page id="p1" label="Start"><astl-arithmetic id="c1" op="*" a="34" b="12">' +
    '<astl-prompt>Oblicz.</astl-prompt></astl-arithmetic></astl-page></astl-doc>';
  const line = (editor: AstlEditor) =>
    surface(editor)?.querySelector<HTMLElement>('.astl-block-summary') as HTMLElement;

  it("shows the numbers of a calculation under its task, in the author's language, and follows the card", async () => {
    const { editor } = await mountEditor({ value: SUM, attributes: { locale: 'pl' } });
    expect(text(line(editor))).toBe('34 · 12');
    expect([line(editor).lang, line(editor).isContentEditable]).toEqual(['pl', false]);
    const prompt = frame(editor, 'Oblicz.').querySelector('astl-prompt') ?? frame(editor, 'Oblicz.');
    expect(line(editor).getBoundingClientRect().top).toBeGreaterThan(prompt.getBoundingClientRect().top);
    const change = async (from: string, to: string) => {
      editor.adapter?.replaceElement('c1', (editor.adapter.getElement('c1') ?? '').replace(from, to));
      await settled(editor);
    };
    await change('op="*"', 'op="-"');
    expect(text(line(editor))).toBe('34 − 12');
    // A number taken away leaves its place marked.
    await change(' b="12"', '');
    expect(text(line(editor))).toBe('34 − ?');
    // No part of the source, and no line for a type whose text says it all.
    expect(editor.value).not.toContain('summary');
    // The numbers are written in the card, so a press on them opens it.
    const beside = await mountEditor({
      value: SUM.replace('<astl-arithmetic', '<p>Start.</p><astl-arithmetic'),
    });
    await caretAfter(beside.editor, 'Start');
    expect(beside.editor.adapter?.getSelection()).toBeNull();
    await userEvent.click(line(beside.editor));
    await settled(beside.editor);
    expect(beside.editor.adapter?.getSelection()).toEqual({ id: 'c1', tag: 'astl-arithmetic' });
    expect(deepActiveElement()?.closest('.ProseMirror')).not.toBeNull();
    const other = await mountEditor({ value: DOC });
    expect(surface(other.editor)?.querySelectorAll('.astl-block-summary')).toHaveLength(0);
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
