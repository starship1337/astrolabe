/**
 * Advice by score in `<astl-editor>`: the menu's "Advice by score" (two bands on the page itself, wherever the cursor
 * is, the first to write in), its box on the page (whose points, a bar of the bands, where each begins and ends, its
 * text), a band added and taken away, the scores that are in two bands or in none said as soon as they are, and the
 * preview, which shows the advice with the score.
 */
import type { AstlPlayer } from '@astl/player';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { expectTargets, root, text, waitFor } from '../../editor/src/testing/kit.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import { caretAfter, kit, mountEditor, openMenu, settled, surface, tiptap } from './testing/editor.js';

afterEach(() => {
  document.body.replaceChildren();
});

const ADVICE =
  '<astl-score-bands><astl-score-band max="49"><p>Powtórz lekcje.</p></astl-score-band>' +
  '<astl-score-band min="50" max="84"><p>Nieźle.</p><ul><li><p>Przejrzyj błędy.</p></li></ul></astl-score-band>' +
  '<astl-score-band min="85"><p>Świetnie!</p></astl-score-band></astl-score-bands>';
const GAP = '<p>Stolicą Polski jest <astl-gap id="g1" answer="Warszawa"></astl-gap>.</p>';
const doc = (content: string) =>
  `<astl-doc lang="pl"><astl-page id="p1" check="">${content}</astl-page></astl-doc>`;
/** The advice in the source, without the document around it. */
const written = (editor: AstlEditor) =>
  /<astl-score-bands.*<\/astl-score-bands>/.exec(editor.value)?.[0] ?? null;
const mount = (content: string, width = 1024) =>
  mountEditor({ attributes: { locale: 'pl' }, value: doc(content), width });
const box = (editor: AstlEditor) => surface(editor)?.querySelector<HTMLElement>('.astl-bands') as HTMLElement;
const bands = (editor: AstlEditor) => [...box(editor).querySelectorAll<HTMLElement>('.astl-band')];
/** Where the band number `n` begins and ends, as its fields. */
const fields = (editor: AstlEditor, n: number) =>
  [...(bands(editor)[n]?.querySelectorAll('input') ?? [])] as [HTMLInputElement, HTMLInputElement];
const scores = (editor: AstlEditor) =>
  bands(editor).map((_, n) =>
    fields(editor, n)
      .map((field) => field.value)
      .join('-'),
  );
const notes = (editor: AstlEditor) => [...box(editor).querySelectorAll('.astl-frame-note-text')].map(text);
/** What `validate` says of the advice, in the author's words. */
const said = (editor: AstlEditor) =>
  editor.authoring
    .validate(editor.value)
    .issues.filter(({ code }) => /^SCORE_BANDS_(GAP|OVERLAP)$/.test(code))
    .map((issue) => editor.authoring.describe(issue));
const button = (editor: AstlEditor, name: string, within: HTMLElement = box(editor)) =>
  [...within.querySelectorAll('button')].find(
    (b) => b.getAttribute('aria-label') === name || text(b) === name,
  ) ?? null;
const press = async (editor: AstlEditor, name: string, within?: HTMLElement) => {
  await userEvent.click(button(editor, name, within) as HTMLButtonElement);
  await settled(editor);
};
/** Types a score into a field and leaves it, as an author does. */
const fill = async (editor: AstlEditor, field: HTMLInputElement, value: string) => {
  await userEvent.fill(field, value);
  await userEvent.tab();
  await settled(editor);
};
/** Presses the menu's "Advice by score", as an author does. */
const insert = async (editor: AstlEditor) => {
  const menu = await openMenu(editor);
  const entry = [...root(menu).querySelectorAll('button')].find((b) => text(b).startsWith('Rada zależna'));
  await userEvent.click(entry as HTMLButtonElement);
  await settled(editor);
};
const STARTER =
  '<astl-score-band max="49"><p></p></astl-score-band><astl-score-band min="50"><p></p></astl-score-band>';

describe('the menu', () => {
  it('puts two bands after the block with the cursor, in one undo step, the first to write in', async () => {
    const { editor } = await mount(`${GAP}<p>Koniec.</p>`);
    const before = editor.value;
    const after = before.replace(
      '<p>Koniec.</p>',
      `<astl-score-bands>${STARTER}</astl-score-bands><p>Koniec.</p>`,
    );
    await caretAfter(editor, 'Polski');
    await insert(editor);
    expect(editor.value).toBe(after);
    editor.adapter?.undo?.();
    await settled(editor);
    expect(editor.value).toBe(before);
    await caretAfter(editor, 'Polski');
    await insert(editor);
    await userEvent.keyboard('Powtórz.');
    await settled(editor);
    expect(editor.value).toBe(after.replace('<p></p>', '<p>Powtórz.</p>'));
  });

  it('puts the next advice for the points of its page: the whole has one already', async () => {
    const { editor } = await mount(`${GAP}${ADVICE}<p>Koniec.</p>`);
    await caretAfter(editor, 'Koniec.');
    await insert(editor);
    expect(editor.value).toContain(
      `<p>Koniec.</p><astl-score-bands score="page">${STARTER}</astl-score-bands></astl-page>`,
    );
    // Where only a page has its own, the next is for the whole.
    editor.value = doc(
      `${GAP}${ADVICE.replace('<astl-score-bands>', '<astl-score-bands score="page">')}<p>Koniec.</p>`,
    );
    await settled(editor);
    await caretAfter(editor, 'Koniec.');
    await insert(editor);
    expect(editor.value).toContain(
      `<p>Koniec.</p><astl-score-bands>${STARTER}</astl-score-bands></astl-page>`,
    );
  });

  it.each([
    ['a frame', '<astl-box><p>W ramce.</p></astl-box>', 'W ramce'],
    [
      'a column',
      '<astl-columns><astl-column><p>W kolumnie.</p></astl-column><astl-column><p></p></astl-column></astl-columns>',
      'W kolumnie',
    ],
    ['a table', '<table><tbody><tr><td><p>W komórce.</p></td></tr></tbody></table>', 'W komórce'],
    ['a list', '<ul><li><p>Na liście.</p></li></ul>', 'Na liście'],
    ['a page hint', '<astl-hint><p>W podpowiedzi.</p></astl-hint>', 'W podpowiedzi'],
  ])('puts it on the page itself, after %s with the cursor', async (_, block, needle) => {
    const { editor } = await mount(`${GAP}${block}<p>Koniec.</p>`);
    const before = editor.value;
    await caretAfter(editor, needle);
    await insert(editor);
    expect(editor.value).toBe(
      before.replace('<p>Koniec.</p>', `<astl-score-bands>${STARTER}</astl-score-bands><p>Koniec.</p>`),
    );
    // What it wrote is where the engine takes advice.
    expect(editor.authoring.validate(editor.value).issues.map(({ code }) => code)).not.toContain(
      'CHILD_NOT_ALLOWED',
    );
  });

  it('is not offered in a reference sheet, which has no score', async () => {
    const { editor } = await mountEditor({
      attributes: { locale: 'pl' },
      value: `<astl-doc lang="pl"><astl-reference id="r1" label="Wzory"><p>Wzór.</p></astl-reference><astl-page id="p1">${GAP}</astl-page></astl-doc>`,
    });
    const offered = async () =>
      [...root(await openMenu(editor)).querySelectorAll('button')].some((b) =>
        text(b).startsWith('Rada zależna'),
      );
    await caretAfter(editor, 'Polski');
    expect(await offered()).toBe(true);
    await userEvent.keyboard('{Escape}');
    await caretAfter(editor, 'Wzór');
    expect(await offered()).toBe(false);
  });
});

describe('the box on the page', () => {
  it('keeps the source as written, and shows whose points, a bar of the bands, their scores and texts', async () => {
    const { editor } = await mount(GAP + ADVICE);
    expect(written(editor)).toBe(ADVICE);
    expect(text(box(editor).querySelector('.astl-help-head'))).toContain('Rada zależna od wyniku');
    const score = box(editor).querySelector('select') as HTMLSelectElement;
    expect([score.getAttribute('aria-label'), score.selectedOptions[0]?.text]).toEqual([
      'Dla punktów',
      'Dla punktów z całości',
    ]);
    expect(scores(editor)).toEqual(['0-49', '50-84', '85-100']);
    expect(fields(editor, 1).map((field) => field.getAttribute('aria-label'))).toEqual([
      'Od ilu procent punktów',
      'Do ilu procent punktów',
    ]);
    // Said with the band they are of: each band has the same controls.
    expect(
      bands(editor).map((band) => band.querySelector('[role="group"]')?.getAttribute('aria-label')),
    ).toEqual(['Przedział od 0 do 49%', 'Przedział od 50 do 84%', 'Przedział od 85 do 100%']);
    // The bar has a part per band, as wide as its scores, in the colour of the stripe beside its text.
    const bar = box(editor).querySelector('.astl-bands-bar') as HTMLElement;
    const whole = bar.getBoundingClientRect().width;
    const parts = [...bar.querySelectorAll('span')];
    expect(parts.map((part) => Math.round((part.getBoundingClientRect().width / whole) * 100))).toEqual([
      50, 35, 15,
    ]);
    expect(parts.map((part) => getComputedStyle(part).backgroundColor)).toEqual(
      bands(editor).map((band) => getComputedStyle(band).borderInlineStartColor),
    );
    expect(new Set(parts.map((part) => getComputedStyle(part).backgroundColor)).size).toBe(3);
    expect([...box(editor).querySelectorAll('.astl-bands-marks > span')].map(text)).toEqual([
      '0%',
      '50%',
      '85%',
      '100%',
    ]);
    // What the fields say already is not read twice.
    expect(box(editor).querySelector('.astl-bands-scale')?.getAttribute('aria-hidden')).toBe('true');
    expect(notes(editor)).toEqual([]);
    // Bold and lists are written in place, as in any text of the page.
    await caretAfter(editor, 'Świetnie!');
    await userEvent.keyboard(' Idź dalej.');
    await settled(editor);
    expect(written(editor)).toBe(ADVICE.replace('Świetnie!', 'Świetnie! Idź dalej.'));
  });

  it('writes whose points they are, the whole being what it means without the attribute', async () => {
    const { editor } = await mount(GAP + ADVICE);
    const score = box(editor).querySelector('select') as HTMLSelectElement;
    await userEvent.selectOptions(score, 'Dla punktów z tej strony');
    await settled(editor);
    expect(written(editor)).toBe(ADVICE.replace('<astl-score-bands>', '<astl-score-bands score="page">'));
    await userEvent.selectOptions(score, 'Dla punktów z całości');
    await settled(editor);
    expect(written(editor)).toBe(ADVICE);
  });

  it('writes where a band begins and ends once the field is left; the ends of the scale need no attribute', async () => {
    const { editor } = await mount(GAP + ADVICE);
    const [, max] = fields(editor, 0);
    await userEvent.fill(max, '5');
    // Not yet: the 5 of a 59 is a band of its own.
    expect(written(editor)).toBe(ADVICE);
    await fill(editor, max, '59');
    expect(written(editor)).toContain('<astl-score-band max="59">');
    await fill(editor, fields(editor, 1)[0], '60');
    expect(written(editor)).toContain('<astl-score-band min="60" max="84">');
    // Beyond the scale is its end, a fraction the nearest whole percentage, an empty field no attribute.
    await fill(editor, fields(editor, 1)[1], '120');
    expect(written(editor)).toContain('<astl-score-band min="60"><p>Nieźle.');
    expect(fields(editor, 1)[1].value).toBe('100');
    await fill(editor, fields(editor, 1)[1], '84.4');
    expect(written(editor)).toContain('<astl-score-band min="60" max="84">');
    expect(fields(editor, 1)[1].value).toBe('84');
    await fill(editor, fields(editor, 2)[0], '');
    expect(written(editor)).toContain('<astl-score-band><p>Świetnie!');
    expect(fields(editor, 2)[0].value).toBe('0');
    // Each change is a step of its own, undone from the field too: with nothing half typed there, by the document.
    fields(editor, 2)[0].focus();
    await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');
    await settled(editor);
    expect(scores(editor)).toEqual(['0-59', '60-84', '85-100']);
    expect(written(editor)).toContain('<astl-score-band min="85"><p>Świetnie!');
    // A number half typed is the field's own to undo.
    await userEvent.fill(fields(editor, 2)[0], '9');
    await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}');
    await settled(editor);
    expect(fields(editor, 2)[0].value).toBe('85');
    expect(scores(editor)).toEqual(['0-59', '60-84', '85-100']);
  });

  it('says at once which scores are in two bands or in none, in the words of the issues, until they fit', async () => {
    const { editor } = await mount(GAP + ADVICE);
    await fill(editor, fields(editor, 0)[1], '59');
    await fill(editor, fields(editor, 2)[0], '90');
    expect(notes(editor)).toHaveLength(2);
    expect(notes(editor)).toEqual(said(editor));
    expect(notes(editor)[0]).toContain('50% do 59%');
    expect(notes(editor)[1]).toContain('85% do 89%');
    expect(
      [...box(editor).querySelectorAll('.astl-frame-note')].map((n) => (n as HTMLElement).dataset.severity),
    ).toEqual(['error', 'warning']);
    const status = box(editor).querySelector('[role="status"]') as HTMLElement;
    expect(status.lang).toBe('pl');
    // A score of one percentage is said as one.
    await fill(editor, fields(editor, 0)[1], '50');
    expect(notes(editor)).toEqual(said(editor));
    expect(notes(editor)[0]).toContain('50%');
    expect(notes(editor)[0]).not.toContain('do 50%');
    await fill(editor, fields(editor, 0)[1], '49');
    await fill(editor, fields(editor, 2)[0], '85');
    expect(notes(editor)).toEqual([]);
    expect(status.childElementCount).toBe(0);
  });

  it('adds a band for the scores without one, else for half of the widest, each time to write in', async () => {
    const { editor } = await mount(
      `${GAP}<astl-score-bands><astl-score-band max="39"><p>A</p></astl-score-band><astl-score-band min="60"><p>C</p></astl-score-band></astl-score-bands>`,
    );
    await press(editor, 'Dodaj przedział');
    await userEvent.keyboard('B');
    await settled(editor);
    expect(written(editor)).toBe(
      '<astl-score-bands><astl-score-band max="39"><p>A</p></astl-score-band><astl-score-band min="40" max="59"><p>B</p></astl-score-band><astl-score-band min="60"><p>C</p></astl-score-band></astl-score-bands>',
    );
    // The widest, 60 to 100, keeps its lower half; the new one starts on a round percentage.
    await press(editor, 'Dodaj przedział');
    expect(scores(editor)).toEqual(['0-39', '40-59', '60-79', '80-100']);
    expect(notes(editor)).toEqual([]);
    // One undo takes the band away and gives its half back.
    editor.adapter?.undo?.();
    await settled(editor);
    expect(scores(editor)).toEqual(['0-39', '40-59', '60-100']);
    await press(editor, 'Dodaj przedział');
    await userEvent.keyboard('D');
    await settled(editor);
    expect(written(editor)).toContain(
      '<astl-score-band min="80"><p>D</p></astl-score-band></astl-score-bands>',
    );
  });

  it('adds none where each band is one percentage, changing nothing', async () => {
    const all = Array.from(
      { length: 101 },
      (_, n) => `<astl-score-band min="${n}" max="${n}"><p>x</p></astl-score-band>`,
    );
    const { editor } = await mount(`${GAP}<astl-score-bands>${all.join('')}</astl-score-bands>`);
    const before = editor.value;
    await press(editor, 'Dodaj przedział');
    expect(editor.value).toBe(before);
  });

  it('takes a band away with its button, named by it; the only one goes with its box', async () => {
    const { editor } = await mount(GAP + ADVICE);
    await press(editor, 'Usuń przedział', bands(editor)[1]);
    expect(scores(editor)).toEqual(['0-49', '85-100']);
    expect(notes(editor)).toEqual(said(editor));
    expect(notes(editor)[0]).toContain('50% do 84%');
    await press(editor, 'Usuń przedział', bands(editor)[1]);
    const only = button(editor, 'Usuń przedział', bands(editor)[0]) as HTMLButtonElement;
    expect(getComputedStyle(only).display).toBe('none');
    await press(editor, 'Usuń radę zależną od wyniku');
    expect(editor.value).toBe(doc(GAP));
  });

  it('takes an empty band away with Backspace or Delete, the cursor in the one next to it, and with the last its box', async () => {
    const empty = (scores: string) => `<astl-score-band ${scores}><p></p></astl-score-band>`;
    const { editor } = await mount(
      `${GAP}<astl-score-bands><astl-score-band max="49"><p>A</p></astl-score-band>${empty('min="50" max="84"')}${empty('min="85"')}</astl-score-bands>`,
    );
    const line = (n: number) => bands(editor)[n]?.querySelector('p') as HTMLElement;
    expect(line(1).dataset.placeholder).toBe('Napisz radę...');
    await userEvent.click(line(1));
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(scores(editor)).toEqual(['0-49', '85-100']);
    await userEvent.keyboard('B');
    await settled(editor);
    expect(written(editor)).toContain('<astl-score-band max="49"><p>AB</p></astl-score-band>');
    await userEvent.click(line(1));
    await userEvent.keyboard('{Delete}');
    await settled(editor);
    expect(scores(editor)).toEqual(['0-49']);
    // Text is not taken away with a key: "Usuń" is for that.
    await userEvent.keyboard('{Backspace}{Backspace}');
    await settled(editor);
    expect(written(editor)).toBe(
      '<astl-score-bands><astl-score-band max="49"><p></p></astl-score-band></astl-score-bands>',
    );
    await userEvent.keyboard('{Backspace}');
    await settled(editor);
    expect(editor.value).toBe(doc(GAP));
  });

  it('loses nothing of advice written in a wrong way: the issues say what is wrong', async () => {
    const { editor } = await mount(GAP);
    for (const [content, kept] of [
      // Scores the engine refuses stay, and nothing is guessed from them.
      [
        '<astl-score-bands score="lesson"><astl-score-band min="half"><p>A</p></astl-score-band><astl-score-band min="60"><p>B</p></astl-score-band></astl-score-bands>',
        null,
      ],
      // A band outside the wrapper gets one.
      [
        '<astl-score-band max="49"><p>A</p></astl-score-band>',
        '<astl-score-bands><astl-score-band max="49"><p>A</p></astl-score-band></astl-score-bands>',
      ],
    ] as const) {
      editor.value = doc(GAP + content);
      await settled(editor);
      expect(written(editor)).toBe(kept ?? content);
    }
    editor.value = doc(
      `${GAP}<astl-score-bands score="lesson"><astl-score-band min="half"><p>A</p></astl-score-band><astl-score-band min="60"><p>B</p></astl-score-band></astl-score-bands>`,
    );
    await settled(editor);
    expect(box(editor).querySelector('select')?.value).toBe('lesson');
    expect(notes(editor)).toEqual([]);
    await fill(editor, fields(editor, 0)[1], '59');
    expect(written(editor)).toContain('<astl-score-band min="half" max="59">');
  });

  it('is compact, in reach of the keyboard and without axe violations, wide and at 320 px', async () => {
    for (const width of [1024, 320]) {
      const { editor } = await mount(`${GAP}${ADVICE}`, width);
      const editing = surface(editor) as HTMLElement;
      expect(editing.scrollWidth, `${width} px`).toBeLessThanOrEqual(editing.clientWidth);
      expectTargets(box(editor), `${width} px`, { buttons: 24, fields: 24 });
      await expectNoSeriousViolations(surface(editor) as HTMLElement);
      // The marks of the bar stand apart; one without room is left to the fields.
      const marks = [...box(editor).querySelectorAll<HTMLElement>('.astl-bands-marks > span')].filter(
        (mark) => getComputedStyle(mark).display !== 'none',
      );
      const ranges = marks.map((mark) => {
        const range = document.createRange();
        range.selectNodeContents(mark);
        return range.getBoundingClientRect();
      });
      for (const [i, rect] of ranges.entries())
        if (i > 0) expect(rect.left, `${width} px, mark ${i}`).toBeGreaterThan(ranges[i - 1]?.right ?? 0);
      expect(marks.map(text)).toEqual(width === 320 ? ['0%', '50%', '100%'] : ['0%', '50%', '85%', '100%']);
      // Tab goes through its controls in the order they stand.
      const controls = [...box(editor).querySelectorAll<HTMLElement>('select, input, button')].filter(
        (control) => getComputedStyle(control).display !== 'none',
      );
      (controls[0] as HTMLElement).focus();
      for (const control of controls.slice(1, 5)) {
        await userEvent.tab();
        expect(document.activeElement).toBe(control);
      }
      document.body.replaceChildren();
    }
  });

  it('shows the advice of the page in the preview once the page is checked', async () => {
    const { editor } = await mount(
      GAP + ADVICE.replace('<astl-score-bands>', '<astl-score-bands score="page">'),
    );
    const { preview } = kit(editor);
    await preview.refresh();
    const player = preview.player as AstlPlayer;
    const check = await waitFor(() =>
      player.shadowRoot?.querySelector<HTMLElement>('.astl-help[data-page] [part~="check-button"]'),
    );
    check.click();
    const advice = await waitFor(() => player.shadowRoot?.querySelector<HTMLElement>('[part~="advice"]'));
    expect(text(advice)).toContain('Powtórz lekcje.');
    // A host's stylesheet reaches it as the rest of the preview's help.
    expect(preview.getAttribute('exportparts')).toContain('advice: preview-advice');
    expect(tiptap(editor).isEditable).toBe(true);
  });
});
