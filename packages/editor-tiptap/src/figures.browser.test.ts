/**
 * Figures and graphs an author draws (`<astl-figure>`) in `<astl-editor>`: "Figure or graph" in the insert menu opens
 * the board students draw on over the whole window, and what is on it goes in at the cursor: on a page as a block with a
 * caption to write, in the text of a prompt, an option, a table's cell or a diagram's box as a word would. On the
 * surface it is drawn as students see it, named by what they hear of it; a double-click, Enter, "Edit" in its bar and
 * its card open the board on it again. The same place takes pictures and formulas.
 */
import { writeDrawing } from '@astl/core/drawing';
import type { AstlFigureDialog, AstlFormulaDialog } from '@astl/editor';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { root, text, waitFor } from '../../editor/src/testing/kit.js';
import { button, click, keys, press, type WithBoard } from '../../player/src/testing/board.js';
import { deepActiveElement } from '../../player/src/testing/dom.js';
import { expectNoSeriousViolations } from '../../player/src/testing/invariants.js';
import type { AstlEditor } from './element.js';
import {
  caretAfter,
  expectNoOverflow,
  kit,
  mountEditor,
  openMenu,
  settled,
  surface,
  tiptap,
} from './testing/editor.js';

const TRIANGLE = writeDrawing([
  {
    type: 'polygon',
    points: [
      [40, 140],
      [200, 140],
      [100, 40],
    ],
    names: ['A', 'B', 'C'],
    angles: ['45°', '45°', '?'],
  },
]);
const GRAPH = writeDrawing([
  {
    type: 'axes',
    at: [100, 100],
    x: { from: -2, to: 2, square: 0.5 },
    y: { from: -2, to: 2, square: 0.5 },
    graphs: [{ latex: '\\frac{x}{2}' }],
  },
]);

const doc = (body: string, lang = 'en') => `<astl-doc lang="${lang}">${body}</astl-doc>`;
const body = (editor: AstlEditor) => editor.value.replace(/^<astl-doc[^>]*>|<\/astl-doc>$/g, '');
const figure = (id: string, drawing = TRIANGLE, more = '') =>
  `<astl-figure id="${id}"${more}>${drawing}</astl-figure>`;
const choice = (prompt: string, option: string) =>
  `<astl-choice id="q1"><astl-prompt>${prompt}</astl-prompt><astl-option id="a" correct="">${option}</astl-option><astl-option id="b">No</astl-option></astl-choice>`;

const undo = async (editor: AstlEditor) => {
  editor.adapter?.undo?.();
  await settled(editor);
};
/** The figures on the surface, as they are drawn. */
const drawn = (editor: AstlEditor) => [
  ...(surface(editor)?.querySelectorAll<HTMLElement>('astl-figure') ?? []),
];
const pictureOf = (one: HTMLElement | undefined) => one?.shadowRoot?.querySelector('svg') ?? null;
const lettersOf = (one: HTMLElement | undefined) =>
  [...(pictureOf(one)?.querySelectorAll('text') ?? [])].map((el) => el.textContent);
const card = (editor: AstlEditor) => root(kit(editor).inspector);
/** What the forms of the styles there are called. */
const stylesOf = (place: ParentNode) =>
  [...place.querySelectorAll('[data-style-target]')].map((button) => text(button));

type Board = AstlFigureDialog & WithBoard;
/** The board of the figure dialog in `place`, once it is open over the window. */
const boardIn = (place: ShadowRoot): Promise<Board> =>
  waitFor(() => {
    const dialog = place.querySelector<Board>('astl-figure-dialog');
    return dialog?.shadowRoot?.querySelector('dialog[open]') ? dialog : null;
  });
const isOpen = (board: Board) => board.shadowRoot?.querySelector('dialog[open]') !== null;
/** The name of the tool in hand. */
const tool = (board: Board) =>
  board.shadowRoot?.querySelector('[data-row="tools"] [aria-pressed="true"]')?.getAttribute('aria-label');

/** Writes into a field of the figure's panel: the corners, the angles, the sides. */
async function label(board: Board, at: string, written: string): Promise<void> {
  const input = await waitFor(() =>
    board.shadowRoot?.querySelector<HTMLInputElement>(`input.label[data-at="${at}"]`),
  );
  await userEvent.fill(input, written);
}

/** "Figure or graph" from the Elements menu, at the cursor. */
async function ask(editor: AstlEditor): Promise<Board> {
  const menu = await openMenu(editor);
  await userEvent.click(root(menu).querySelector('[data-content="figure"]') as HTMLElement);
  return boardIn(root(kit(editor).toolbar));
}

/** Waits until these letters are on the board: what draws them loads with the first figure or axes. */
const shows = (board: Board, letters: string) =>
  waitFor(() => board.shadowRoot?.querySelector('svg.drawing')?.textContent?.includes(letters));

/** Opens the labels of the triangle there, writes its third angle and is done. */
async function measure(board: Board): Promise<void> {
  await shows(board, '45°');
  await keys(board, '{Control>}a{/Control}', '{Enter}');
  await label(board, 'angles 2', '80');
  await press(board, 'Done');
}

/** Takes a triangle from the palette, with an angle, and is done. */
async function drawTriangle(board: Board): Promise<void> {
  await press(board, 'Figures');
  // The palette loads the first time one asks for it.
  await waitFor(() => board.shadowRoot?.querySelector('.tile'));
  await press(board, 'Triangle');
  await click(board, [300, 200]);
  await label(board, 'angles 0', '40');
  await press(board, 'Done');
}

beforeEach(() => page.viewport(1280, 900));

afterEach(() => {
  document.body.replaceChildren();
});

describe('"Figure or graph" from the insert menu', () => {
  it('Given the cursor in a paragraph, When the author takes a triangle on the board and is done, Then the figure stands after it, drawn and described, its caption to write; two steps to undo', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Look at the triangle.</p><p>After</p>') });
    await caretAfter(editor, 'triangle.');
    const before = body(editor);
    const board = await ask(editor);
    expect(board.shadowRoot?.querySelector('dialog')?.getAttribute('aria-label') ?? '').toContain('Figure');
    // Nothing is there yet: it begins with the pen, and says what there is to take.
    expect(tool(board)).toBe('Draw');
    expect(text(board.shadowRoot?.querySelector('.sheet'))).toContain('Take a figure or axes');
    await drawTriangle(board);
    await waitFor(() => drawn(editor).length > 0 && pictureOf(drawn(editor)[0]));
    expect(isOpen(board)).toBe(false);
    expect(body(editor)).toMatch(
      /^<p>Look at the triangle\.<\/p><figure><astl-figure id="figure-1">\{"format":"drawing\/3".+\}<\/astl-figure><\/figure><p>After<\/p>$/,
    );
    const [one] = drawn(editor);
    expect(lettersOf(one)).toEqual(expect.arrayContaining(['A', 'B', 'C', '40°']));
    expect(one?.getAttribute('role')).toBe('img');
    expect(one?.getAttribute('aria-label')).toBe('Triangle ABC. Angle A: 40°');
    // The cursor waits in the caption, which says so until something is written.
    const caption = surface(editor)?.querySelector('figcaption') as HTMLElement;
    expect(getComputedStyle(caption, '::before').content).toBe('"Caption"');
    await waitFor(() => deepActiveElement() === surface(editor));
    await userEvent.keyboard('Figure 1');
    await settled(editor);
    expect(body(editor)).toContain('</astl-figure><figcaption>Figure 1</figcaption></figure><p>After</p>');
    expect(getComputedStyle(caption, '::before').content).toBe('none');
    // Its card is open: the figure is what the cursor is in.
    expect(text(card(editor).querySelector('h2'))).toBe('Figure');
    await undo(editor);
    await undo(editor);
    expect(body(editor)).toBe(before);
  });

  it('puts nothing in when nothing was drawn, and gives the text its focus back', async () => {
    const { editor } = await mountEditor({ value: doc('<p>Look here.</p>') });
    await caretAfter(editor, 'here.');
    const inserted: string[] = [];
    editor.addEventListener('astl-inserted', (event) => inserted.push((event as CustomEvent).detail.html));
    const board = await ask(editor);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => !isOpen(board));
    await settled(editor);
    expect(body(editor)).toBe('<p>Look here.</p>');
    expect(inserted).toEqual([]);
  });

  it('speaks Polish to a Polish author, and describes a figure in the language of the exercise', async () => {
    const { editor } = await mountEditor({
      value: doc(`<p>Tu</p><figure>${figure('figure-1')}</figure>`, 'en'),
      attributes: { locale: 'pl' },
    });
    await caretAfter(editor, 'Tu');
    const menu = await openMenu(editor);
    const entry = root(menu).querySelector('[data-content="figure"]') as HTMLElement;
    expect(text(entry.querySelector('.label'))).toBe('Figura lub wykres funkcji');
    // After the picture, before the formula.
    const content = [...root(menu).querySelectorAll('[data-content]')].map((el) =>
      el.getAttribute('data-content'),
    );
    expect(content.slice(0, 3)).toEqual(['picture', 'figure', 'formula']);
    await userEvent.click(entry);
    const board = await boardIn(root(kit(editor).toolbar));
    expect(button(board, 'Gotowe')).toBeTruthy();
    expect(text(board.shadowRoot?.querySelector('.sheet'))).toContain('Weź z paska figurę albo osie');
    await press(board, 'Gotowe');
    expect(drawn(editor)[0]?.getAttribute('aria-label')).toBe(
      'Triangle ABC. Angle A: 45°, angle B: 45°, angle C: ?',
    );
  });
});

describe('a figure in the text of a component', () => {
  const BOX =
    '<astl-diagram shape="chain"><astl-node>Start</astl-node><astl-node>End</astl-node></astl-diagram>';
  const CELL = '<table><tbody><tr><td>Here</td><td>There</td></tr></tbody></table>';

  it.each([
    ['a prompt', choice('Which one?', 'Yes'), 'Which one?', '</astl-prompt>'],
    ['an option', choice('Which one?', 'Yes'), 'Yes', '</astl-option>'],
    ["a table's cell", CELL, 'Here', '</td>'],
    ["a diagram's box", BOX, 'Start', '</astl-node>'],
  ])(
    'goes in %s at the cursor, selected with its card, and what is typed beside it goes there',
    async (_, source, words, end) => {
      const { editor } = await mountEditor({ value: doc(source) });
      await caretAfter(editor, words);
      await drawTriangle(await ask(editor));
      await waitFor(() => pictureOf(drawn(editor)[0]));
      expect(body(editor)).toContain(`${words}<astl-figure id="figure-1">{`);
      expect(body(editor)).not.toContain('<figure>');
      await waitFor(() => deepActiveElement() === surface(editor));
      expect(editor.adapter?.getSelection()).toEqual({ id: 'figure-1', tag: 'astl-figure' });
      expect(text(card(editor).querySelector('h2'))).toBe('Figure');
      await userEvent.keyboard('{ArrowRight}');
      await userEvent.keyboard('x');
      await settled(editor);
      expect(body(editor)).toContain(`}</astl-figure>x${end}`);
      // Everything else is as it was.
      expect(body(editor).replace(/<astl-figure.*<\/astl-figure>x/, '')).toBe(source);
    },
  );

  it('is what the card and the engine see, not the question around it', async () => {
    const { editor } = await mountEditor({ value: doc(choice('Which one?', figure('graph', GRAPH))) });
    await waitFor(() => pictureOf(drawn(editor)[0]));
    expect(body(editor)).toBe(choice('Which one?', figure('graph', GRAPH)));
    await userEvent.click(drawn(editor)[0] as HTMLElement);
    await settled(editor);
    expect(editor.adapter?.getSelection()).toEqual({ id: 'graph', tag: 'astl-figure' });
    expect(text(card(editor).querySelector('h2'))).toBe('Figure');
    expect(editor.adapter?.getElement('graph')).toBe(figure('graph', GRAPH));
    // The question's own card names its options by what the figure says, not by what it holds.
    await caretAfter(editor, 'Which one?');
    await settled(editor);
    const says = text(card(editor).querySelector('.fields'));
    expect(says).toContain('Coordinate axes');
    expect(says).not.toContain('drawing/');
  });

  it('a picture and a formula go in there too', async () => {
    const src = 'https://assets.example.org/a.png';
    const { editor } = await mountEditor({ value: doc(choice('Which one?', 'Yes')) });
    await caretAfter(editor, 'Yes');
    editor.adapter?.insert(`<img src="${src}" alt="A leaf">`);
    await settled(editor);
    expect(body(editor)).toBe(choice('Which one?', `Yes<img src="${src}" alt="A leaf">`));
    await caretAfter(editor, 'one?');
    const menu = await openMenu(editor);
    await userEvent.click(root(menu).querySelector('[data-content="formula"]') as HTMLElement);
    const dialog = root(kit(editor).toolbar).querySelector('astl-formula-dialog') as AstlFormulaDialog;
    const input = await waitFor(
      () =>
        dialog.shadowRoot
          ?.querySelector('dialog[open] astl-formula-input')
          ?.shadowRoot?.querySelector<HTMLInputElement>('.formula-input') ?? null,
    );
    await userEvent.fill(input, 'y = x');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => body(editor).includes('<astl-latex>'));
    expect(body(editor)).toContain('Which one?<astl-latex>');
    // A block still goes after the question, where blocks stand.
    await caretAfter(editor, 'one?');
    editor.adapter?.insert('<p>After it</p>');
    await settled(editor);
    expect(body(editor)).toMatch(/<\/astl-choice><p>After it<\/p>$/);
  });
});

describe('a figure on the surface', () => {
  const PLACES = `<h2>Shapes</h2><p>See ${figure('f1')} there.</p><figure>${figure('f2', GRAPH, ' alt="Half of x" paper="squares"')}<figcaption>A graph</figcaption></figure><figure><figcaption>First</figcaption>${figure('f3')}</figure><table><tbody><tr><td>${figure('f4')}</td></tr></tbody></table>${choice(`Which ${figure('f5')}?`, figure('f6', GRAPH))}<astl-callout id="c1" kind="tip"><p>${figure('f7')}</p><figure>${figure('f8')}</figure></astl-callout>`;

  it('stands in every place a picture has as written, drawn, named, and opaque to the text; axe passes', async () => {
    const { editor } = await mountEditor({ value: doc(PLACES) });
    expect(body(editor)).toBe(PLACES);
    await waitFor(() => drawn(editor).length === 8 && drawn(editor).every(pictureOf));
    const triangle = 'Triangle ABC. Angle A: 45°, angle B: 45°, angle C: ?';
    const axes = expect.stringMatching(/^Coordinate axes, .+ Graph of y = x\/2$/);
    expect(drawn(editor).map((one) => one.getAttribute('aria-label'))).toEqual([
      triangle,
      'Half of x',
      triangle,
      triangle,
      triangle,
      axes,
      triangle,
      triangle,
    ]);
    expect(surface(editor)?.textContent).not.toContain('drawing/');
    // On its paper, as students have it.
    expect(drawn(editor)[1]?.getAttribute('paper')).toBe('squares');
    // An edit elsewhere leaves them alone.
    await caretAfter(editor, 'Shapes');
    await userEvent.keyboard('!');
    await settled(editor);
    expect(body(editor)).toBe(PLACES.replace('Shapes', 'Shapes!'));
    await expectNoSeriousViolations(editor);
  });

  it('keeps its source through the HTML view, and takes what is written there', async () => {
    const { editor } = await mountEditor({ value: doc(PLACES) });
    editor.view = 'source';
    await settled(editor);
    editor.view = 'visual';
    await settled(editor);
    expect(body(editor)).toBe(PLACES);
    editor.value = doc(`<p>One</p><figure>${figure('f1', GRAPH)}</figure>`);
    await waitFor(() => drawn(editor).length === 1 && pictureOf(drawn(editor)[0]));
    expect(lettersOf(drawn(editor)[0])).toContain('x');
  });

  it('says so in its place when its drawing cannot be read, and the problem names it', async () => {
    const { editor } = await mountEditor({
      value: doc(`<p>One</p><figure><astl-figure id="f1">nothing</astl-figure></figure>`),
    });
    await waitFor(() => surface(editor)?.querySelector('.astl-picture-alt') ?? null);
    expect(text(surface(editor)?.querySelector('.astl-picture'))).toBe(
      'Figure (not shown: its drawing cannot be read)',
    );
    expect(body(editor)).toContain('<astl-figure id="f1">nothing</astl-figure>');
    const issue = await waitFor(() =>
      root(kit(editor).issues).querySelector('[data-code="FIGURE_DRAWING_INVALID"]'),
    );
    await userEvent.click(issue.querySelector('button') ?? issue);
    await settled(editor);
    expect(editor.adapter?.getSelection()).toEqual({ id: 'f1', tag: 'astl-figure' });
  });

  it('grows and shrinks with the width its author gives it', async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<figure>${figure('f1')}</figure><figure>${figure('f2', TRIANGLE, ' style="width: 60%"')}</figure><p>${figure('f3', TRIANGLE, ' style="width: 80px"')}</p>`,
      ),
    });
    await waitFor(() => drawn(editor).length === 3 && drawn(editor).every(pictureOf));
    const width = (n: number) => pictureOf(drawn(editor)[n])?.getBoundingClientRect().width ?? 0;
    const column = surface(editor)?.querySelector('figure')?.getBoundingClientRect().width ?? 0;
    expect(width(0)).toBeLessThan(250);
    expect(width(1)).toBeCloseTo(column * 0.6, -1);
    expect(width(2)).toBeCloseTo(80, 0);
  });

  it('takes a width from a drag of its corner, in the text and as a block, and follows the pointer', async () => {
    for (const [value, holder] of [
      [`<p>Look ${figure('f1')} here.</p>`, '.astl-picture'],
      [`<figure>${figure('f1')}</figure>`, 'figure'],
    ] as const) {
      const { editor } = await mountEditor({ value: doc(value) });
      await waitFor(() => pictureOf(drawn(editor)[0]));
      await userEvent.click(drawn(editor)[0] as HTMLElement);
      await settled(editor);
      const place = surface(editor)?.querySelector(holder) as HTMLElement;
      const handle = place.querySelector('.astl-picture-handle') as HTMLElement;
      // Only a real pointer can be captured.
      handle.setPointerCapture = () => {};
      const at = handle.getBoundingClientRect().left;
      const pointer = (type: string, dx: number) =>
        handle.dispatchEvent(new PointerEvent(type, { clientX: at + dx, pointerId: 1, cancelable: true }));
      const before = pictureOf(drawn(editor)[0])?.getBoundingClientRect().width ?? 0;
      const dx = holder === 'figure' ? -200 : 100;
      pointer('pointerdown', 0);
      pointer('pointermove', dx);
      await new Promise(requestAnimationFrame);
      const going = pictureOf(drawn(editor)[0])?.getBoundingClientRect().width ?? 0;
      expect(Math.abs(going - before), holder).toBeGreaterThan(50);
      pointer('pointerup', dx);
      await settled(editor);
      expect(body(editor), holder).toMatch(
        holder === 'figure'
          ? /^<figure style="width: \d+%;?">/
          : /<astl-figure id="f1" style="width: \d+%;?">/,
      );
      expect(pictureOf(drawn(editor)[0])?.getBoundingClientRect().width).toBeCloseTo(going, -1);
      document.body.replaceChildren();
    }
  });

  it('goes with a hint into a gap in a sentence: its picture and the words of its caption, never its drawing as text', async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<p>The angle is <astl-gap id="g1" answer="90"></astl-gap>.</p><astl-hint><p>Look.</p><figure>${figure('f1')}<figcaption>A triangle</figcaption></figure></astl-hint>`,
      ),
    });
    const move = await waitFor(() =>
      surface(editor)?.querySelector<HTMLSelectElement>('.astl-help-box .astl-help-move'),
    );
    move.dispatchEvent(new FocusEvent('focus'));
    await userEvent.selectOptions(move, [...move.options].at(-1) as HTMLOptionElement);
    await settled(editor);
    expect(body(editor)).toBe(
      `<p>The angle is <astl-gap id="g1" answer="90"><astl-hint>Look.<br>${figure('f1')} A triangle</astl-hint></astl-gap>.</p>`,
    );
  });

  it('gets an id of its own when it is pasted again, in a question too', async () => {
    const { editor } = await mountEditor({
      value: doc(`<p>Start</p>${choice('Which?', `Yes ${figure('figure-1')}`)}`),
    });
    await caretAfter(editor, 'Start');
    tiptap(editor).view.pasteHTML(
      `<p>one</p><figure>${figure('figure-1')}</figure><p>${figure('figure-1')} two</p>`,
    );
    await settled(editor);
    const ids = [...body(editor).matchAll(/<astl-figure id="([^"]+)"/g)].map(([, id]) => id);
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
    expect(ids).toContain('figure-1');
  });

  it('is left at the end of its caption by Enter, which starts a line under it', async () => {
    const { editor } = await mountEditor({
      value: doc(`<figure>${figure('f1')}<figcaption>A triangle</figcaption></figure><p>After</p>`),
    });
    await caretAfter(editor, 'A triangle');
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('Next');
    await settled(editor);
    expect(body(editor)).toBe(
      `<figure>${figure('f1')}<figcaption>A triangle</figcaption></figure><p>Next</p><p>After</p>`,
    );
  });
});

describe('a figure changed', () => {
  const VALUE = doc(
    `<p>Before</p><figure>${figure('f1', TRIANGLE, ' alt="A roof"')}<figcaption>A triangle</figcaption></figure><p>Text ${figure('f2', GRAPH)} on.</p>`,
  );
  /** The board of the editor's own dialog: what opens from the surface. */
  const surfaceBoard = (editor: AstlEditor) => boardIn(root(editor));

  it('Given a figure, When the author double-clicks it, changes an angle and is done, Then the new drawing is there with its alt text and caption, one step to undo', async () => {
    const { editor } = await mountEditor({ value: VALUE });
    await waitFor(() => pictureOf(drawn(editor)[0]));
    await userEvent.dblClick(drawn(editor)[0] as HTMLElement);
    const board = await surfaceBoard(editor);
    // What is there is there to be picked: a press on its corner or its side opens its labels.
    expect(tool(board)).toBe('Select and move');
    await shows(board, '45°');
    await measure(board);
    await waitFor(() => lettersOf(drawn(editor)[0]).includes('80°'));
    expect(body(editor)).toMatch(
      /^<p>Before<\/p><figure><astl-figure id="f1" alt="A roof">.+80°.+<\/astl-figure><figcaption>A triangle<\/figcaption><\/figure>/,
    );
    expect(deepActiveElement()).toBe(surface(editor));
    await undo(editor);
    expect(editor.value).toBe(VALUE);
    expect(lettersOf(drawn(editor)[0])).toContain('?');
  });

  it('stays as it was, with nothing to undo, when nothing changed', async () => {
    const { editor } = await mountEditor({ value: VALUE });
    await waitFor(() => pictureOf(drawn(editor)[1]));
    await userEvent.dblClick(drawn(editor)[1] as HTMLElement);
    const board = await surfaceBoard(editor);
    await press(board, 'Done');
    await waitFor(() => !isOpen(board));
    await settled(editor);
    expect(editor.value).toBe(VALUE);
    expect(tiptap(editor).can().undo()).toBe(false);
  });

  it('opens on Enter while it is selected, and on "Edit" in its bar', async () => {
    const { editor } = await mountEditor({ value: VALUE });
    await waitFor(() => pictureOf(drawn(editor)[1]));
    // Beside the figure in the text, the arrow selects it.
    await caretAfter(editor, 'Text ');
    await userEvent.keyboard('{ArrowRight}');
    await settled(editor);
    expect(editor.adapter?.getSelection()).toEqual({ id: 'f2', tag: 'astl-figure' });
    await userEvent.keyboard('{Enter}');
    let board = await surfaceBoard(editor);
    await press(board, 'Done');
    await waitFor(() => !isOpen(board));
    await userEvent.click(drawn(editor)[0] as HTMLElement);
    const edit = await waitFor(() => {
      const one = editor.querySelector<HTMLElement>('.astl-surface .astl-picture-edit');
      return one?.checkVisibility() ? one : null;
    });
    expect(edit.closest('[role="toolbar"], [role="group"]')?.getAttribute('aria-label')).toBe(
      'Figure: A roof',
    );
    await userEvent.click(edit);
    board = await surfaceBoard(editor);
    await shows(board, '45°');
    await press(board, 'Done');
  });

  it('keeps the author where the cursor was, though the figure moved while the board was open', async () => {
    const { editor } = await mountEditor({ value: VALUE });
    await waitFor(() => pictureOf(drawn(editor)[0]));
    await userEvent.dblClick(drawn(editor)[0] as HTMLElement);
    const board = await surfaceBoard(editor);
    // Someone else's edit before it, as a host's collaboration would make.
    const { view } = tiptap(editor);
    view.dispatch(view.state.tr.insertText('Well ', 1));
    await measure(board);
    await waitFor(() => lettersOf(drawn(editor)[0]).includes('80°'));
    expect(body(editor)).toMatch(/^<p>Well Before<\/p><figure><astl-figure id="f1" alt="A roof">.+80°/);
  });
});

describe("a figure's card", () => {
  const VALUE = doc(`<p>Before</p><figure>${figure('f1')}</figure><p>After</p>`);

  async function mountSelected(width = 1024, locale = 'en') {
    const mounted = await mountEditor({ value: VALUE, width, attributes: { locale } });
    await waitFor(() => pictureOf(drawn(mounted.editor)[0]));
    await userEvent.click(drawn(mounted.editor)[0] as HTMLElement);
    await settled(mounted.editor);
    return mounted;
  }

  it('writes its alt text, with the description there while it is empty, and its paper', async () => {
    const { editor } = await mountSelected();
    expect(text(card(editor).querySelector('h2'))).toBe('Figure');
    const alt = card(editor).querySelector('textarea[data-name="alt"]') as HTMLTextAreaElement;
    expect(alt.value).toBe('');
    expect(alt.placeholder).toBe('Triangle ABC. Angle A: 45°, angle B: 45°, angle C: ?');
    await userEvent.fill(alt, 'A triangle with one angle to find');
    await settled(editor);
    expect(body(editor)).toContain('<astl-figure id="f1" alt="A triangle with one angle to find">');
    await waitFor(
      () => drawn(editor)[0]?.getAttribute('aria-label') === 'A triangle with one angle to find' || null,
    );
    const paper = card(editor).querySelector('select[data-name="paper"]') as HTMLSelectElement;
    expect([...paper.options].map((one) => text(one))).toEqual(['Plain', 'Lines', 'Squares', 'Dots']);
    await userEvent.selectOptions(paper, 'squares');
    await settled(editor);
    expect(body(editor)).toContain('paper="squares"');
    await waitFor(() => drawn(editor)[0]?.getAttribute('paper') === 'squares' || null);
    await userEvent.selectOptions(paper, 'Plain');
    await userEvent.clear(alt);
    await settled(editor);
    expect(body(editor)).toBe(`<p>Before</p><figure>${figure('f1')}</figure><p>After</p>`);
    // Its look is a press away, not what the card opens with: it is no picture without anything else to set.
    expect(card(editor).querySelector('astl-style-form')).toBeNull();
    expect(stylesOf(card(editor))).toEqual(['Block style', 'Figure and caption style', 'Figure style']);
    // In the toolbar's menu it is called so too, and over the form that opens there.
    const bar = root(kit(editor).toolbar);
    await userEvent.click(bar.querySelector('[data-id="style"]') as HTMLElement);
    const menu = await waitFor(() => bar.querySelector<HTMLElement>('#style:popover-open'));
    expect(stylesOf(menu)).toEqual([
      'Block style…',
      'Figure and caption style…',
      'Figure style…',
      'Manage styles…',
    ]);
    await userEvent.click(menu.querySelector('[data-style-target="picture"]') as HTMLElement);
    const panel = await waitFor(() => bar.querySelector<HTMLElement>('#panel:popover-open'));
    expect(panel.ariaLabel).toBe('Figure style');
  });

  it("takes the place of a picture's look, which opens by itself: between the two each has its own", async () => {
    const { editor } = await mountEditor({
      value: doc(
        `<p><img src="https://assets.example.org/a.png" alt="A leaf"> and ${figure('f1')} here.</p>`,
      ),
    });
    await waitFor(() => pictureOf(drawn(editor)[0]));
    const picture = surface(editor)?.querySelector('.astl-picture:has(img)') as HTMLElement;
    for (let i = 0; i < 2; i++) {
      await userEvent.click(picture);
      await waitFor(() => card(editor).querySelector('astl-style-form'));
      expect(card(editor).querySelector('button[data-name="drawing"]')).toBeNull();
      await userEvent.click(drawn(editor)[0] as HTMLElement);
      await waitFor(() => card(editor).querySelector('button[data-name="drawing"]'));
      expect(card(editor).querySelector('astl-style-form')).toBeNull();
    }
  });

  it('opens the board with "Change the drawing", and the figure is what is on it then', async () => {
    const { editor } = await mountSelected();
    const change = card(editor).querySelector('button[data-name="drawing"]') as HTMLButtonElement;
    expect(text(change)).toBe('Change the drawing');
    await userEvent.click(change);
    const board = await boardIn(card(editor));
    await measure(board);
    await waitFor(() => lettersOf(drawn(editor)[0]).includes('80°'));
    await settled(editor);
    // The focus is back on the button, the figure still selected.
    expect(deepActiveElement()).toBe(change);
    expect(editor.adapter?.getSelection()).toEqual({ id: 'f1', tag: 'astl-figure' });
    await undo(editor);
    expect(editor.value).toBe(VALUE);
  });

  it('fits a phone, passes axe with the board too, and speaks Polish', async () => {
    await page.viewport(390, 760);
    const mounted = await mountSelected(390, 'pl');
    const { editor } = mounted;
    expectNoOverflow(mounted);
    expect(text(card(editor).querySelector('h2'))).toBe('Figura');
    const change = card(editor).querySelector('button[data-name="drawing"]') as HTMLButtonElement;
    expect(text(change)).toBe('Zmień rysunek');
    expect(stylesOf(card(editor))).toEqual(['Styl bloku', 'Styl figury z podpisem', 'Styl figury']);
    await expectNoSeriousViolations(editor);
    await userEvent.click(change);
    const board = await boardIn(card(editor));
    await expectNoSeriousViolations(board);
    await press(board, 'Gotowe');
    expect(editor.value).toBe(VALUE);
  });
});
