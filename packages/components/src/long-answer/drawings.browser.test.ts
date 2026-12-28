/**
 * Drawings in a formatted answer, in a real player: the sheet that opens in the text and is done with there, the
 * picture it leaves, the keyboard, the whole window, a place too narrow to draw in, and what the answer is meanwhile.
 * What a drawing is among the lines of a text has tests of its own (text.test.ts), and so has a board.
 */
import { MAX_DRAWING_LENGTH, TEST_POLICY } from '@astl/core';
import { readDrawing } from '@astl/core/drawing';
import { definePlayer } from '@astl/player';
import type { LitElement } from 'lit';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { DRAWINGS } from '../../../core/src/testing/drawings.js';
import { DRAWN_WRITINGS } from '../../../core/src/testing/writings.js';
import * as board from '../../../player/src/testing/board.js';
import {
  expectNoSeriousViolations,
  expectReadableText,
  expectTargetSizes,
} from '../../../player/src/testing/invariants.js';
import { named } from '../testing/names.js';
import { centre, click, drag, type Point } from '../testing/pointer.js';
import { longAnswerElement } from './element.js';
import {
  answer,
  before,
  boxOf,
  button,
  count,
  enter,
  focus,
  keys,
  live,
  type Mounted,
  mod,
  mount as mountWith,
  NAME,
  nameOf,
  type Options,
  rangeOf,
  said,
  select,
  settled,
  textOf,
  tool,
  type,
} from './testing/text.js';

beforeAll(() => {
  definePlayer({ elements: [longAnswerElement] });
});
beforeEach(() => page.viewport(1280, 900));
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.body.removeAttribute('style');
  document.documentElement.removeAttribute('style');
});

const mount = (value = '', options: Options = {}): Promise<Mounted> =>
  mountWith(value, { tools: 'format formula draw', ...options });

const LINE = DRAWINGS.garden;
const BOX = '{"format":"drawing/1","items":[{"type":"rect","at":[40,40],"size":[160,80]}]}';

type Sheet = LitElement & { readonly value: string };
const sheetOf = ({ root }: Mounted): Sheet => root.querySelector('astl-drawing-sheet') as Sheet;
/** The sheet once it is open: its board loads with the first one. */
async function opened(at: Mounted): Promise<Sheet> {
  await vi.waitFor(() => expect(sheetOf(at)).not.toBeNull(), { timeout: 5000 });
  await board.settled(sheetOf(at));
  await settled(at);
  return sheetOf(at);
}
/** Presses the pen, and waits for the sheet. */
async function pen(at: Mounted): Promise<Sheet> {
  await tool(at, 'Drawing');
  return opened(at);
}
async function done(at: Mounted): Promise<void> {
  await board.press(sheetOf(at), 'Done');
  await settled(at);
}
type Corner = readonly [x: number, y: number];
/** Draws a rectangle with the mouse, a whole number of squares from corner to corner. */
async function box(at: Mounted, from: Corner = [40, 40], to: Corner = [200, 120]): Promise<void> {
  const sheet = sheetOf(at);
  if (sheet.renderRoot.querySelector('[data-tool="rect"]') === null) await keys(at, 'R');
  await board.drag(sheet, from, to);
  await settled(at);
}
const pictures = ({ root }: Mounted): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('.drawn')];
const picked = (at: Mounted): boolean[] => pictures(at).map((one) => one.matches('.picked'));
/** The lines of the text as they show: what they say, or how many things are on their drawing. */
const lines = (at: Mounted): (string | number)[] =>
  [...at.root.querySelectorAll('.text > *:not(.astl-width-mark), .still > *')].map((line) =>
    line.matches('.drawn')
      ? (readDrawing((line as HTMLElement).dataset.drawing as string)?.length ?? -1)
      : said(line),
  );

describe('a drawing in the text', () => {
  it('is drawn on a sheet that opens in it, and is a picture there once it is done', async () => {
    const at = await mount();
    await enter(at);
    await type(at, 'My sketch:');
    const sheet = await pen(at);
    // The text stands over it, and the sheet has the focus: its keys are the board's.
    expect([lines(at), at.root.activeElement === sheet, answer(at)]).toEqual([
      ['My sketch:'],
      true,
      'My sketch:',
    ]);
    await box(at);
    expect(answer(at)).toBe(`My sketch:\n${BOX}`);
    await done(at);
    expect([sheetOf(at), focus(at), lines(at)]).toEqual([null, 'text', ['My sketch:', 1, '']]);
    await type(at, 'So 16 by 8.');
    expect([answer(at), count(at)]).toEqual([`My sketch:\n${BOX}\nSo 16 by 8.`, '6 words']);
    const picture = pictures(at)[0] as HTMLElement;
    expect(picture.querySelector('[role="img"]')?.ariaLabel).toBe('Drawing, 1 item');
    // As large as what is on it, and a square more on each side.
    const { width, height } = (picture.querySelector('svg') as Element).getBoundingClientRect();
    expect([width, height].map(Math.round)).toEqual([200, 120]);
  });

  it('has the tools of a board in the place of the text\'s own while it is open, and "Done" at their end', async () => {
    const at = await mount(`Over\n${LINE}\nUnder`);
    expect(at.root.querySelectorAll('.bar .tool')).toHaveLength(9);
    await click(centre(pictures(at)[0]?.firstElementChild as Element));
    await tool(at, 'Draw on');
    const sheet = await opened(at);
    expect(at.root.querySelector('.bar')).toBeNull();
    const names = board.all<HTMLElement>(sheet, '.bar .tool').map(nameOf);
    expect([names[0], names.includes('Formula and calculations'), names.at(-1)]).toEqual([
      'Select and move',
      true,
      'Done',
    ]);
    // Nothing clears it whole, and the whole window is the text's.
    expect(names).not.toContain('Clear the board');
    expect(board.all(sheet, 'button').map(nameOf)).not.toContain('Full window');
    expect(button(at, 'Full window')).toBeDefined();
    // The lines stay where they were, and the sheet between them is as wide as they are.
    expect(lines(at)).toEqual(['Over', 'Under']);
    const [over, under] = [...at.root.querySelectorAll('.still > p')].map((p) => p.getBoundingClientRect());
    const view = board.find(sheet, '.view')?.getBoundingClientRect() as DOMRect;
    expect(view.top).toBeGreaterThanOrEqual(over?.bottom ?? Number.NaN);
    expect(view.bottom).toBeLessThanOrEqual(under?.top ?? Number.NaN);
    expect(Math.abs(view.left - (over?.left ?? 0))).toBeLessThan(3);
    expect(Math.abs(view.right - (over?.right ?? 0))).toBeLessThan(3);
    expect(count(at)).toBe('2 words');
  });

  it('is picked with a press, and drawn on or removed from there; "Undo" brings it back', async () => {
    const at = await mount(`a\n${BOX}\nb`);
    await click(centre(pictures(at)[0]?.firstElementChild as Element));
    await settled(at);
    expect([picked(at), focus(at)]).toEqual([[true], 'text']);
    await tool(at, 'Draw on');
    await opened(at);
    await box(at, [260, 40], [300, 80]);
    await done(at);
    const more = JSON.parse(answer(at).split('\n')[1] as string) as { items: unknown[] };
    expect([more.items.length, picked(at), focus(at)]).toEqual([2, [false], 'text']);
    await keys(at, mod('z'));
    expect(answer(at)).toBe(`a\n${BOX}\nb`);
    await click(centre(pictures(at)[0]?.firstElementChild as Element));
    await tool(at, 'Remove');
    expect([answer(at), focus(at), pictures(at)]).toEqual(['a\nb', 'text', []]);
    await vi.waitFor(() => expect(live(at)).toBe('Drawing removed'));
    await tool(at, 'Undo');
    expect([answer(at), pictures(at).length]).toEqual([`a\n${BOX}\nb`, 1]);
    // Where it was left as it is, the text goes on after it too.
    await userEvent.dblClick(pictures(at)[0]?.firstElementChild as Element);
    await opened(at);
    await done(at);
    await type(at, 'x');
    expect(answer(at)).toBe(`a\n${BOX}\nxb`);
  });

  it('is one letter to the keyboard, which says what it is, opens it and is done with it', async () => {
    const at = await mount(`a\n${BOX}\nb`);
    await select(at, 'a', true);
    await type(at, 'ArrowRight');
    expect(picked(at)).toEqual([true]);
    await vi.waitFor(() => expect(live(at)).toBe('Drawing, 1 item. Enter opens it, Delete removes it.'));
    await type(at, 'Enter');
    const sheet = await opened(at);
    expect(board.focused(sheet)?.className).toBe('sheet');
    await keys(at, 'R', '{ArrowRight}', ' ', '{ArrowRight}', '{ArrowDown}', ' ');
    expect(JSON.parse(answer(at).split('\n')[1] as string).items).toHaveLength(2);
    // The first Escape lets go of what was drawn, the next one of the sheet.
    await keys(at, '{Escape}', '{Escape}');
    expect([sheetOf(at), focus(at)]).toEqual([null, 'text']);
    for (const key of ['x', 'ArrowLeft', 'ArrowLeft'] as const) await type(at, key);
    expect(picked(at)).toEqual([true]);
    await type(at, 'Backspace');
    expect([answer(at), pictures(at)]).toEqual(['a\nxb', []]);
  });

  it('stays where somebody types with it picked: that goes on the line after it', async () => {
    const at = await mount(BOX);
    await click(centre(pictures(at)[0]?.firstElementChild as Element));
    await settled(at);
    // A phone shows no keyboard for a picture.
    expect(textOf(at).inputMode).toBe('none');
    await type(at, 'ab');
    expect([answer(at), textOf(at).inputMode]).toEqual([`${BOX}\nab`, '']);
  });

  it('stays where a whole list goes from beside it, and the text goes on in the place of the list', async () => {
    const list = '* one\n* two';
    for (const [press, text] of [
      [(at: Mounted) => type(at, 'Backspace', 'x'), 'x'],
      [(at: Mounted) => type(at, 'Enter', 'x'), '\nx'],
      [(at: Mounted) => keys(at, mod('x'), mod('v')), list],
    ] as const) {
      const at = await mount(`${BOX}\n${list}`);
      const end = rangeOf(at, 'two').getBoundingClientRect();
      await drag(before(at, 'one'), { x: end.right + 4, y: end.y + end.height / 2 });
      await settled(at);
      await press(at);
      expect([answer(at), picked(at)]).toEqual([`${BOX}\n${text}`, [false]]);
      at.player.remove();
    }
  });

  it('is nothing while nothing is on its sheet, and gone once nothing is left on it', async () => {
    const at = await mount('a');
    await select(at, 'a', true);
    await pen(at);
    await done(at);
    expect([answer(at), pictures(at), button(at, 'Undo').ariaDisabled]).toEqual(['a', [], 'true']);
    await pen(at);
    await box(at);
    await keys(at, mod('z'));
    expect(answer(at)).toBe('a');
    await done(at);
    expect(button(at, 'Undo').ariaDisabled).toBe('true');
    await pen(at);
    await box(at);
    await done(at);
    await click(centre(pictures(at)[0]?.firstElementChild as Element));
    await tool(at, 'Draw on');
    await opened(at);
    await keys(at, mod('a'), '{Delete}');
    await done(at);
    expect([answer(at), pictures(at)]).toEqual(['a', []]);
  });

  it('parts the line it is put in, and the text goes on where somebody presses it', async () => {
    const at = await mount('first\nsecond third\nfourth');
    await select(at, 'second', true);
    const sheet = await pen(at);
    expect(lines(at)).toEqual(['first', 'second', 'third', 'fourth']);
    await keys(at, 'T');
    await board.click(sheet, [60, 60]);
    await settled(at);
    await type(at, 'typed');
    // What is still being typed on the board stays.
    const line = [...at.root.querySelectorAll('.still > p')][3] as Element;
    await click(centre(line));
    await settled(at);
    expect([sheetOf(at), focus(at)]).toEqual([null, 'text']);
    await type(at, '!');
    const [first, second, drawing, third, fourth] = answer(at).split('\n');
    expect([first, second, third, fourth]).toEqual(['first', 'second', ' third', 'fourth!']);
    expect(JSON.parse(drawing as string).items[0].text).toBe('typed');
    // And over the sheet.
    await click(centre(pictures(at)[0]?.firstElementChild as Element));
    await tool(at, 'Draw on');
    await opened(at);
    await click(centre(at.root.querySelector('.still > p') as Element));
    await settled(at);
    await type(at, '!');
    expect(answer(at).split('\n')[0]).toBe('first!');
  });

  it('is cut and pasted with the text around it, and dropped where the tools have no pen', async () => {
    const at = await mount(`a\n${BOX}\nb`);
    await enter(at);
    await keys(at, mod('a'), mod('x'));
    expect(answer(at)).toBe('');
    await keys(at, mod('v'));
    expect([answer(at), pictures(at).length]).toEqual([`a\n${BOX}\nb`, 1]);
    const other = await mountWith('', { tools: 'format' });
    await enter(other);
    await keys(other, mod('v'));
    expect(answer(other)).toBe('a\nb');
    expect(() => button(other, 'Drawing')).toThrow();
  });

  it('takes no more than fits into an answer, and says so on the board', async () => {
    const long = (length: number): string => {
      const text = (n: number) =>
        `{"format":"drawing/1","items":[{"type":"text","at":[40,200],"text":"${'x'.repeat(n)}"}]}`;
      return text(length - text(0).length);
    };
    const at = await mount(`${long(1900)}\n`.repeat(52).trim());
    const room = MAX_DRAWING_LENGTH - answer(at).replaceAll('\n', '').length;
    expect(room).toBeGreaterThan(0);
    await click(centre(pictures(at)[0]?.firstElementChild as Element));
    await tool(at, 'Draw on');
    const sheet = await opened(at);
    const before = answer(at);
    let boxes = 0;
    while (board.find(sheet, '.notice') === null && boxes < 60) {
      await box(at, [40, 40], [60 + 20 * (boxes % 20), 100]);
      boxes++;
    }
    expect(said(board.find(sheet, '.notice'))).toBe(
      'There is no more room on the board. Delete something you do not need.',
    );
    expect(answer(at).length).toBeGreaterThan(before.length);
    expect(answer(at).replaceAll('\n', '').length).toBeLessThanOrEqual(MAX_DRAWING_LENGTH);
    await done(at);
    await type(at, 'Text still goes on.');
    expect(answer(at)).toContain('Text still goes on.');
  });
});

describe('figures in the text', () => {
  it('are taken from a palette in sight as a whole, over what comes after an answer lower than it is', async () => {
    await page.viewport(700, 900);
    const at = await mount();
    const sheet = await pen(at);
    await board.press(sheet, 'Lines and shapes');
    await board.press(sheet, 'Figures');
    const palette = board.find(sheet, '.kinds') as HTMLElement;
    expect(palette.getBoundingClientRect().bottom).toBeGreaterThan(boxOf(at, '.board').bottom);
    // Every tile is where a pointer finds it.
    for (const tile of board.all(sheet, '.tile')) {
      const { x, y } = centre(tile);
      const top = (sheet.renderRoot as ShadowRoot).elementFromPoint(x, y);
      expect(tile.contains(top), tile.textContent).toBe(true);
    }
    // The answer clips its corners again.
    await board.press(sheet, 'Triangle');
    expect(getComputedStyle(at.root.querySelector('.board') as Element).overflow).toBe('clip');
    await board.drag(sheet, [40, 40], [200, 120]);
    await board.keys(sheet, '{Escape}');
    await done(at);
    expect(answer(at)).toContain('"type":"polygon"');
  });
});

describe('a window that an editor opened, for the model answer', () => {
  it('draws the graph of a formula typed for axes, which the student is to draw by hand', async () => {
    const at = await mount();
    const axes = async (name: string): Promise<Sheet> => {
      const sheet = await pen(at);
      expect(board.all<HTMLElement>(sheet, '.bar .tool').map(nameOf)).toContain(name);
      await keys(at, 'G', '{ArrowRight}', '{ArrowRight}', '{Enter}');
      await board.settled(sheet);
      return sheet;
    };
    let closed = false;
    void at.el.openWindow?.().then(() => {
      closed = true;
    });
    await vi.waitFor(() => expect(at.root.querySelector('dialog[open]')).not.toBeNull());
    await settled(at);
    await axes('Axes and graph');
    await type(at, '2x+1');
    await settled(at);
    expect(readDrawing(answer(at))).toMatchObject([{ type: 'axes', graphs: [{ latex: '2x+1' }] }]);
    await done(at);
    await click(centre(button(at, 'Done')));
    await vi.waitFor(() => expect(closed).toBe(true));
    // On the page it is the student's, who draws on the axes.
    const sheet = await axes('Axes');
    expect(board.find(sheet, '.formula-input')).toBeNull();
  });
});

describe('an answer with drawings', () => {
  it.each(Object.entries(DRAWN_WRITINGS))(
    '%s stands handed in just as it stood while it was written',
    async (_, value) => {
      const at = await mount(value);
      const shown = (): unknown[] => {
        const box = textOf(at).getBoundingClientRect();
        return [...textOf(at).querySelectorAll('p, li:not(:has(p)), .drawn > .picture')]
          .filter((line) => said(line) !== '' || line.matches('.picture'))
          .map((line) => {
            const { x, width, height } = line.getBoundingClientRect();
            return [line.ariaLabel ?? said(line), ...[x - box.x, width, height].map(Math.round)];
          });
      };
      const written = shown();
      expect(answer(at)).toBe(value);
      await at.player.submit();
      await settled(at);
      expect(at.root.querySelector('.written')).not.toBeNull();
      expect(shown()).toEqual(written);
      expect(at.root.querySelectorAll('.drawn svg')).toHaveLength(pictures(at).length);
    },
  );

  it('is there again after a reload', async () => {
    const before = await mount(DRAWN_WRITINGS.sketch);
    const snapshot = before.player.getSnapshot();
    document.body.replaceChildren();
    const at = await mount('', { snapshot });
    expect([answer(at), pictures(at).length]).toEqual([DRAWN_WRITINGS.sketch, 1]);
    expect(button(at, 'Undo').ariaDisabled).toBe('true');
  });

  it('from outside takes the place of what is being drawn', async () => {
    const at = await mount('a');
    await enter(at);
    await pen(at);
    await keys(at, 'T');
    await board.click(sheetOf(at), [60, 60]);
    await type(at, 'typed');
    at.player.setAnswers({ [at.el.id]: 'Another one' });
    await settled(at);
    expect([sheetOf(at), answer(at), focus(at)]).toEqual([null, 'Another one', 'text']);
    await type(at, '!');
    expect(answer(at)).toBe('Another one!');
  });

  it('is handed in with what is being drawn', async () => {
    const at = await mount('a', { policy: TEST_POLICY });
    await enter(at);
    await pen(at);
    await box(at);
    // A text that is still being typed too.
    await keys(at, 'T');
    await board.click(sheetOf(at), [60, 180]);
    await type(at, 'typed');
    await at.player.submit();
    await settled(at);
    const [text, drawing] = at.submits[0]?.answers[at.el.id]?.split('\n') ?? [];
    expect([sheetOf(at), text]).toEqual([null, 'a']);
    expect(readDrawing(drawing as string)).toMatchObject([{ type: 'rect' }, { type: 'text', text: 'typed' }]);
    expect([lines(at), at.root.querySelector('.written') !== null]).toEqual([['a', 2], true]);
  });

  it('keeps a drawing it cannot read, which shows as a sheet with nothing on it', async () => {
    const later = '{"format":"drawing/99","items":[{"type":"hologram"}]}';
    const at = await mount(`a\n${later}`);
    await enter(at);
    await type(at, 'b');
    expect(answer(at).split('\n').sort()).toEqual(['a', 'b', later].sort());
    const picture = pictures(at)[0]?.querySelector('[role="img"]') as HTMLElement;
    // Its squares alone.
    expect([picture.ariaLabel, picture.querySelectorAll('svg > *').length]).toEqual(['Drawing, 1 item', 1]);
    const { width, height } = picture.getBoundingClientRect();
    expect([width >= 200, height >= 60]).toEqual([true, true]);
  });
});

describe('the whole window', () => {
  it('has the sheet in the text too: the question stays beside it, and its button in the bar', async () => {
    const at = await mount(`Over\n${BOX}\nUnder`);
    await tool(at, 'Full window');
    const strip = (): DOMRect => boxOf(at, '.strip');
    const before = strip();
    const bar = boxOf(at, '.bar');
    await userEvent.dblClick(pictures(at)[0]?.firstElementChild as Element);
    const sheet = await opened(at);
    expect(strip()).toEqual(before);
    const own = board.find(sheet, '.bar')?.getBoundingClientRect() as DOMRect;
    expect([own.x, own.y, own.width, own.height]).toEqual([bar.x, bar.y, bar.width, bar.height]);
    expect(lines(at)).toEqual(['Over', 'Under']);
    await board.press(sheet, 'Hide the question');
    await settled(at);
    expect(at.root.querySelector('.strip')?.checkVisibility()).toBe(false);
    await board.press(sheet, 'Show the question');
    // One Escape for the sheet, one for the window.
    await board.onSheet(sheet);
    await keys(at, '{Escape}');
    expect([sheetOf(at), focus(at), at.root.querySelector('.window') !== null]).toEqual([null, 'text', true]);
    await keys(at, '{Escape}');
    expect(at.root.querySelector('.window')).toBeNull();
  });

  it('opens with the sheet in it, which goes on there, and is done with both', async () => {
    const at = await mount('a');
    await enter(at);
    await pen(at);
    await keys(at, 'T');
    await board.click(sheetOf(at), [60, 60]);
    await type(at, 'typed');
    await tool(at, 'Full window');
    await settled(at);
    expect(at.root.querySelector('.window astl-drawing-sheet')).not.toBeNull();
    expect(answer(at)).toContain('"text":"typed"');
    await box(at, [100, 100], [200, 160]);
    expect(readDrawing(answer(at).split('\n')[1] as string)).toHaveLength(2);
    await done(at);
    expect([sheetOf(at), focus(at), pictures(at).length]).toEqual([null, 'text', 1]);
    await tool(at, 'Done');
    expect([at.root.querySelector('.window'), pictures(at).length]).toEqual([null, 1]);
  });
});

describe('a page that enlarges itself', () => {
  it('has what is drawn under the pointer, in the text and in the whole window', async () => {
    document.body.style.setProperty('zoom', '1.25');
    const at = await mount('Over');
    await enter(at);
    const sheet = await pen(at);
    /** Draws from a corner of the sheet to another and says where the box stands on the screen, from the sheet's own. */
    const drawnAt = async (from: Corner, to: Corner): Promise<number[]> => {
      const place = (board.find(sheet, '.sheet') as Element).getBoundingClientRect();
      const [a, b] = [from, to].map(([x, y]) => ({ x: place.x + x * 1.25, y: place.y + y * 1.25 })) as [
        Point,
        Point,
      ];
      await keys(at, 'R');
      await drag(a, b);
      await settled(at);
      const box = [...board.all(sheet, '.drawing rect')].at(-1)?.getBoundingClientRect() as DOMRect;
      return [box.x - a.x, box.y - a.y, box.right - b.x, box.bottom - b.y].map(Math.round);
    };
    const still = (gaps: readonly number[]): boolean => gaps.every((gap) => Math.abs(gap) <= 3);
    expect(await drawnAt([40, 40], [200, 120])).toSatisfy(still);
    await tool(at, 'Full window');
    await settled(at);
    expect(await drawnAt([260, 40], [340, 100])).toSatisfy(still);
    await done(at);
    expect(readDrawing(answer(at).split('\n')[1] as string)).toMatchObject([
      { at: [40, 40], size: [160, 80] },
      { at: [260, 40], size: [80, 60] },
    ]);
  });
});

describe('a place too narrow to draw in', () => {
  it('gives the sheet a window of its own with the question, and the text goes on under the pen', async () => {
    await page.viewport(390, 780);
    const at = await mount('Over');
    await enter(at);
    const height = at.el.offsetHeight;
    const sheet = await pen(at);
    const dialog = board.find<HTMLDialogElement>(sheet, 'dialog') as HTMLDialogElement;
    expect([dialog.open, at.el.offsetHeight]).toEqual([true, height]);
    // Its question is the answer's own, in the strip.
    const strip = board.find(sheet, '.strip') as HTMLElement;
    const slotted = (strip.querySelector('slot') as HTMLSlotElement).assignedElements({ flatten: true });
    expect([strip.checkVisibility(), slotted.length > 0]).toEqual([true, true]);
    const prompt = (at.el.querySelector('astl-prompt') as Element).getBoundingClientRect();
    const place = strip.getBoundingClientRect();
    expect([prompt.top >= place.top, prompt.bottom <= place.bottom]).toEqual([true, true]);
    await box(at);
    await board.press(sheet, 'Done');
    await settled(at);
    expect([sheetOf(at), focus(at), answer(at)]).toEqual([null, 'Drawing', `Over\n${BOX}`]);
    expect(at.root.querySelector('.prompt')?.checkVisibility()).toBe(true);
    await enter(at);
    await type(at, 'Under');
    expect(answer(at)).toBe(`Over\n${BOX}\nUnder`);
  });

  it('is what a tablet turned upright may leave: what is drawn stays, and the text goes on', async () => {
    const at = await mount('a');
    await enter(at);
    await pen(at);
    await box(at);
    await page.viewport(500, 900);
    await vi.waitFor(() => expect(sheetOf(at)).toBeNull());
    await settled(at);
    expect([focus(at), answer(at)]).toEqual(['text', `a\n${BOX}`]);
    expect(pictures(at)).toHaveLength(1);
  });

  it.each([320, 360, 390, 430, 480, 520, 600, 700, 800])(
    'keeps every tool in its bar at %i px',
    async (width) => {
      await page.viewport(width, 800);
      const at = await mount(DRAWN_WRITINGS.sketch);
      const inside = (bar: Element): void => {
        const place = bar.getBoundingClientRect();
        for (const one of bar.querySelectorAll('.tool')) {
          const { left, right, top, bottom } = one.getBoundingClientRect();
          expect
            .soft([left >= place.left - 0.5, right <= place.right + 0.5], nameOf(one))
            .toEqual([true, true]);
          expect.soft([top >= place.top, bottom <= place.bottom + 0.5], nameOf(one)).toEqual([true, true]);
        }
        expect(place.height).toBeLessThan(60);
      };
      inside(at.root.querySelector('.bar') as Element);
      expect(nameOf(button(at, 'Drawing'))).toBe('Drawing');
      expect(nameOf(button(at, 'Undo'))).toBe('Undo');
      await click(centre(pictures(at)[0]?.firstElementChild as Element));
      await settled(at);
      const pill = boxOf(at, '.drawn .pill');
      expect(pill.right).toBeLessThanOrEqual(boxOf(at, '.text').right);
      await tool(at, 'Draw on');
      inside(board.find(await opened(at), '.bar') as Element);
    },
  );
});

describe('looks and names', () => {
  const states = {
    finished: async (_at: Mounted) => undefined,
    picked: async (at: Mounted) => {
      await click(centre(pictures(at)[0]?.firstElementChild as Element));
      await settled(at);
    },
    drawing: async (at: Mounted) => {
      await states.picked(at);
      await tool(at, 'Draw on');
      await opened(at);
    },
    'in the whole window': async (at: Mounted) => {
      await tool(at, 'Full window');
      await states.drawing(at);
    },
    'handed in': async (at: Mounted) => {
      await at.player.submit();
      await settled(at);
    },
  };

  for (const theme of ['light', 'dark', 'hc'] as const)
    it.each(Object.entries(states))(`can be read and pressed, ${theme}: %s`, async (_, act) => {
      const at = await mount(DRAWN_WRITINGS.sketch, theme === 'light' ? {} : { theme });
      await act(at);
      await expectNoSeriousViolations(at.player);
      expectReadableText(at.root);
      expectTargetSizes(at.root);
      const sheet = sheetOf(at);
      if (sheet === null) return;
      expectReadableText(sheet.renderRoot as ShadowRoot);
      expectTargetSizes(sheet.renderRoot as ShadowRoot);
    });

  it('has the name of its question while it is written, and a drawing says how much is on it', async () => {
    const at = await mount(DRAWN_WRITINGS.sketch);
    expect(await named('textbox')).toEqual([NAME]);
    const names = pictures(at).map((one) => one.querySelector('[role="img"]')?.ariaLabel);
    expect(names).toEqual([`Drawing, ${readDrawing(DRAWINGS.garden)?.length} items`]);
  });

  it('reads from the right where the content does, its drawings from the left', async () => {
    const at = await mount(`שלום\n${BOX}`, { lang: 'he' });
    await click(centre(pictures(at)[0]?.firstElementChild as Element));
    await settled(at);
    const [text, picture] = [boxOf(at, '.text p'), boxOf(at, '.drawn > .picture')];
    expect(Math.abs(text.right - picture.right)).toBeLessThan(2);
    await tool(at, 'Draw on');
    const sheet = await opened(at);
    expect(getComputedStyle(board.find(sheet, '.view') as Element).direction).toBe('ltr');
    await done(at);
    expect(answer(at)).toBe(`שלום\n${BOX}`);
  });

  it('shows in forced colours', async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    try {
      const at = await mount(DRAWN_WRITINGS.sketch);
      await states.picked(at);
      const { outlineStyle, borderTopStyle } = getComputedStyle(
        at.root.querySelector('.drawn > .picture') as Element,
      );
      expect([outlineStyle, borderTopStyle]).toEqual(['solid', 'solid']);
      await tool(at, 'Draw on');
      const view = board.find(await opened(at), '.view') as Element;
      expect(getComputedStyle(view).borderTopStyle).toBe('solid');
      await expectNoSeriousViolations(at.player);
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
  });
});
