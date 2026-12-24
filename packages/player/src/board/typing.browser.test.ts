/** Texts and formulas typed on the board: where they go, what is reported while they are typed, when they are done. */
import type { DrawingItem } from '@astl/core/drawing';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  all,
  type BoardHost,
  boardWindow,
  button,
  click,
  drawn,
  find,
  keys,
  mountBoard,
  press,
  settled,
} from '../testing/board.js';

beforeAll(() => boardWindow());
afterEach(() => document.body.replaceChildren());

const focused = (host: BoardHost): Element | null => (host.renderRoot as ShadowRoot).activeElement;
const texts = (host: BoardHost): unknown[] =>
  drawn(host).map((item) => (item.type === 'text' ? item.text : item.type === 'formula' ? item.latex : item));
/** The formula field: its module loads with the first formula. */
const field = (host: BoardHost): Promise<HTMLInputElement> =>
  vi.waitFor(async () => {
    await settled(host);
    const input = find<HTMLInputElement>(host, '.formula-input');
    expect(focused(host)).toBe(input);
    return input as HTMLInputElement;
  });

const TEXT: DrawingItem = { type: 'text', at: [100, 100], text: 'bok', size: [34, 26] };
const FORMULA: DrawingItem = { type: 'formula', at: [100, 200], latex: 'a^{2}', size: [18, 26] };

describe('a text', () => {
  it('is typed where the press was, and counts from its first letter', async () => {
    const host = await mountBoard();
    await press(host, 'Tekst');
    await click(host, [200, 114]);
    expect(focused(host)).toBe(find(host, '.typing > textarea'));
    expect(host.reported).toEqual([]);
    await keys(host, '2', '4');
    // Nothing waits for the end of the typing to be kept.
    expect(host.reported).toHaveLength(2);
    expect(drawn(host)).toMatchObject([{ type: 'text', at: [200, 100], text: '24' }]);
    await keys(host, ' m', '{Enter}', 'bok', '{Escape}');
    expect(texts(host)).toEqual(['24 m\nbok']);
    const [item] = drawn(host) as readonly [DrawingItem & { size: readonly number[] }];
    expect(item.size[1]).toBe(52);
    // Done: the next press picks and moves, and the keyboard goes on from the sheet.
    expect(find(host, '.typing')).toBeNull();
    expect(focused(host)).toBe(find(host, '.sheet'));
    expect(button(host, 'Zaznacz i przesuń').getAttribute('aria-pressed')).toBe('true');
  });

  it('is one step to undo, however long it was typed', async () => {
    const host = await mountBoard({ items: [TEXT] });
    await press(host, 'Tekst');
    await click(host, [300, 114]);
    await keys(host, 'dwa', ' słowa', '{Escape}');
    expect(texts(host)).toEqual(['bok', 'dwa słowa']);
    await press(host, 'Cofnij');
    expect(texts(host)).toEqual(['bok']);
    await press(host, 'Ponów');
    expect(texts(host)).toEqual(['bok', 'dwa słowa']);
  });

  it('left without a letter is nothing', async () => {
    const host = await mountBoard();
    await press(host, 'Tekst');
    await click(host, [200, 114]);
    await keys(host, '   ', '{Escape}');
    expect([host.value, host.reported]).toEqual(['', []]);
    expect(button(host, 'Cofnij').getAttribute('aria-disabled')).toBe('true');
  });

  it('wraps at the edge of the sheet, and keeps its lines for any other screen', async () => {
    const written = 'jeden dwa trzy cztery pięć sześć siedem osiem';
    const host = await mountBoard({ width: 700 });
    const sheet = find(host, '.sheet') as HTMLElement;
    await press(host, 'Tekst');
    await click(host, [480, 114]);
    await keys(host, written);
    const [text] = texts(host) as [string];
    expect(text.split('\n').length).toBeGreaterThan(1);
    expect(text.replaceAll('\n', ' ')).toBe(written);
    // Its lines are those of the field on the sheet, which has not shrunk to make room.
    const box = (find(host, '.typing') as HTMLElement).getBoundingClientRect();
    expect(box.height).toBe(text.split('\n').length * 26);
    expect(box.right).toBeLessThan(sheet.getBoundingClientRect().right);
    await keys(host, '{Escape}');
    expect(texts(host)).toEqual([text]);
  });

  it('begun near the edge, moves left as far as it needs, and back', async () => {
    const host = await mountBoard({ width: 700 });
    await press(host, 'Tekst');
    await click(host, [660, 114]);
    await keys(host, 'a');
    expect(drawn(host)).toMatchObject([{ at: [660, 100], text: 'a' }]);
    await keys(host, 'bcdefghi');
    const [item] = drawn(host) as readonly [DrawingItem & { at: readonly number[]; size: readonly number[] }];
    const [x, width] = [item.at[0] as number, item.size[0] as number];
    // As far as the edge, less the frame of what is typed.
    expect(x + width).toBe((find(host, '.sheet') as HTMLElement).clientWidth - 8);
    expect(item).toMatchObject({ text: 'abcdefghi' });
    await keys(host, '{Backspace}'.repeat(8));
    expect(drawn(host)).toMatchObject([{ at: [660, 100], text: 'a' }]);
  });

  it('opens again on a press with its tool or on two with the pointer, and is typed on', async () => {
    const host = await mountBoard({ items: [TEXT] });
    await press(host, 'Tekst');
    await click(host, [110, 110]);
    await keys(host, ' a', '{Escape}');
    expect(texts(host)).toEqual(['bok a']);
    await click(host, [110, 110]);
    await click(host, [110, 110]);
    expect(focused(host)).toBe(find(host, '.typing > textarea'));
    await keys(host, 'b', '{Escape}');
    expect(texts(host)).toEqual(['bok ab']);
    await press(host, 'Cofnij');
    await press(host, 'Cofnij');
    expect(texts(host)).toEqual(['bok']);
  });

  it('opened and left as it was makes no step to undo, and emptied it is gone', async () => {
    const host = await mountBoard({ items: [TEXT, FORMULA] });
    await press(host, 'Tekst');
    await click(host, [110, 110]);
    await keys(host, '{Escape}');
    expect(host.reported).toEqual([]);
    expect(button(host, 'Cofnij').getAttribute('aria-disabled')).toBe('true');
    await press(host, 'Tekst');
    await click(host, [110, 110]);
    await keys(host, '{Backspace}{Backspace}{Backspace}', '{Escape}');
    expect(texts(host)).toEqual(['a^{2}']);
    await press(host, 'Cofnij');
    expect(texts(host)).toEqual(['bok', 'a^{2}']);
  });

  it('two presses on the empty sheet begin one too', async () => {
    const host = await mountBoard();
    await press(host, 'Zaznacz i przesuń');
    await click(host, [200, 114]);
    await click(host, [200, 114]);
    await keys(host, 'a');
    expect(drawn(host)).toMatchObject([{ type: 'text', at: [200, 100], text: 'a' }]);
  });

  it('a press on the sheet ends the typing, and draws or writes nothing more', async () => {
    const host = await mountBoard();
    await press(host, 'Tekst');
    await click(host, [200, 114]);
    await keys(host, 'a');
    await click(host, [400, 200]);
    expect([texts(host), find(host, '.typing')]).toEqual([['a'], null]);
  });

  it('the focus gone from the board ends it too, with nothing lost', async () => {
    const host = await mountBoard();
    const after = document.createElement('button');
    after.textContent = 'dalej';
    document.body.append(after);
    await press(host, 'Tekst');
    await click(host, [200, 114]);
    await keys(host, 'a');
    await userEvent.click(after);
    await vi.waitFor(() => expect(find(host, '.typing')).toBeNull());
    await settled(host);
    expect(texts(host)).toEqual(['a']);
    expect(document.activeElement).toBe(after);
    await press(host, 'Cofnij');
    expect(host.value).toBe('');
  });

  it('is restyled while it is typed, and the field keeps the focus', async () => {
    const host = await mountBoard();
    await press(host, 'Tekst');
    await click(host, [200, 114]);
    await keys(host, 'a');
    await press(host, 'Czerwony');
    await press(host, 'Większe pismo');
    await keys(host, 'b', '{Control>}b{/Control}', 'c');
    expect(drawn(host)).toMatchObject([{ text: 'abc', color: 'red', large: true, bold: true }]);
    expect(focused(host)).toBe(find(host, '.typing > textarea'));
    await keys(host, '{Escape}');
    // One step, with its look.
    await press(host, 'Cofnij');
    expect(host.value).toBe('');
  });

  it('a letter that chooses a tool is a letter in a text', async () => {
    const host = await mountBoard();
    await press(host, 'Tekst');
    await click(host, [200, 114]);
    await keys(host, 'L', 'g', '{Escape}');
    expect(texts(host)).toEqual(['Lg']);
  });
});

describe('a formula', () => {
  it('is typed under the sheet and drawn on it, and Enter opens the next line under it', async () => {
    const host = await mountBoard();
    await press(host, 'Wzór i obliczenia');
    await click(host, [200, 114]);
    const input = await field(host);
    await keys(host, 'd^2=24^2+10^2');
    expect(drawn(host)).toMatchObject([{ type: 'formula', at: [200, 100], latex: 'd^{2}=24^{2}+10^{2}' }]);
    expect(find(host, '.typed math')).not.toBeNull();
    await keys(host, '{Enter}');
    expect(input.value).toBe('');
    expect(focused(host)).toBe(input);
    await keys(host, 'd=26', '{Enter}');
    expect(drawn(host)).toMatchObject([
      { at: [200, 100], latex: 'd^{2}=24^{2}+10^{2}' },
      { at: [200, 140], latex: 'd=26' },
    ]);
    // Enter with nothing typed: that was the last line.
    await keys(host, '{Enter}');
    expect([drawn(host).length, find(host, '.dock'), focused(host)]).toEqual([2, null, find(host, '.sheet')]);
    await press(host, 'Cofnij');
    expect(texts(host)).toEqual(['d^{2}=24^{2}+10^{2}']);
  });

  it('is written in chemistry too, and the drawing keeps which', async () => {
    const host = await mountBoard();
    await press(host, 'Wzór i obliczenia');
    await click(host, [200, 114]);
    await field(host);
    await press(host, 'Zapis chemiczny');
    await field(host);
    await keys(host, '2H2+O2->2H2O', '{Enter}', 'H2O', '{Escape}');
    expect(drawn(host)).toMatchObject([
      { type: 'formula', notation: 'chemistry' },
      { type: 'formula', notation: 'chemistry' },
    ]);
  });

  it('opens again as it was typed, in its own notation', async () => {
    const host = await mountBoard({
      items: [
        FORMULA,
        { type: 'formula', at: [300, 200], latex: '\\ce{H2O}', notation: 'chemistry', size: [40, 26] },
      ],
    });
    await press(host, 'Wzór i obliczenia');
    await click(host, [106, 210]);
    const input = await field(host);
    expect(input.value).toBe('a^2');
    await keys(host, '+1', '{Escape}');
    expect(texts(host)[0]).toBe('a^{2}+1');
    await click(host, [310, 210]);
    await click(host, [310, 210]);
    await field(host);
    expect(button(host, 'Zapis chemiczny').getAttribute('aria-pressed')).toBe('true');
    await keys(host, '{Escape}');
    expect(texts(host)).toEqual(['a^{2}+1', '\\ce{H2O}']);
    await click(host, [310, 210]);
    await click(host, [310, 210]);
    await field(host);
    await keys(host, '+CO2', '{Escape}');
    expect(texts(host)[1]).toBe('\\ce{H2O + CO2}');
  });

  it.each([
    ['on the page', {}],
    ['on a board that fills its place', { fills: 560 }],
  ])('stays in sight over its dock as that grows with the table of elements, %s', async (_, setup) => {
    const host = await mountBoard({ rows: 60, ...setup });
    const boxOf = (part: string): DOMRect => (find(host, part) as HTMLElement).getBoundingClientRect();
    await press(host, 'Wzór i obliczenia');
    // As low as the board shows.
    const { top } = boxOf('.sheet');
    await click(host, [500, Math.min(boxOf('.view').bottom, window.innerHeight) - top - 30]);
    await field(host);
    await press(host, 'Zapis chemiczny');
    await keys(host, 'H2O');
    const before = boxOf('.dock').top;
    await press(host, 'Pierwiastki');
    expect(boxOf('.dock').top).toBeLessThan(before - 100);
    expect(boxOf('.typed').bottom).toBeLessThanOrEqual(boxOf('.dock').top);
    expect(boxOf('.typed').top).toBeGreaterThanOrEqual(boxOf('.bar').bottom);
  });

  it('its signs go into the field, and the board keeps the focus there', async () => {
    const host = await mountBoard();
    await press(host, 'Wzór i obliczenia');
    await click(host, [200, 114]);
    const input = await field(host);
    const sign = all(host, '.dock .key').find((key) => /Pierwiastek\s*$/.test(key.textContent));
    await userEvent.click(sign as Element);
    await settled(host);
    expect(focused(host)).toBe(input);
    await keys(host, '9', '{Escape}');
    expect(texts(host)).toEqual(['\\sqrt{9}']);
  });
});

it('a text and a formula take as much of the sheet whatever the size of the text on the page', async () => {
  const written = async (): Promise<readonly DrawingItem[]> => {
    const host = await mountBoard({ width: 1200 });
    await press(host, 'Tekst');
    await click(host, [100, 114]);
    await keys(host, 'bok', '{Escape}');
    await press(host, 'Wzór i obliczenia');
    await click(host, [300, 114]);
    await field(host);
    await keys(host, 'x^2+y_1', '{Escape}');
    const items = drawn(host);
    host.remove();
    return items;
  };
  const normal = await written();
  document.documentElement.style.setProperty('font-size', '200%');
  try {
    expect(await written()).toEqual(normal);
  } finally {
    document.documentElement.style.removeProperty('font-size');
  }
});

it('nothing moves when the typing ends: a text and a formula are drawn where they were typed', async () => {
  const host = await mountBoard();
  const place = (node: Element | Range | null) => (node as Element).getBoundingClientRect();
  const expectThere = (now: DOMRect, was: DOMRect) => {
    expect([now.left, now.top]).toEqual([expect.closeTo(was.left, 0), expect.closeTo(was.top, 0)]);
    // Where letters are hinted (Linux), a word is up to a px wider in a drawing than in a line of text.
    expect(Math.abs(now.width - was.width)).toBeLessThan(2);
  };
  await press(host, 'Tekst');
  await click(host, [100, 114]);
  await keys(host, 'bok');
  const typed = document.createRange();
  typed.selectNodeContents(find(host, '.typing > span') as Element);
  const text = place(typed);
  await keys(host, '{Escape}');
  expectThere(place(find(host, 'svg.drawing text')), text);
  await press(host, 'Wzór i obliczenia');
  await click(host, [300, 114]);
  await field(host);
  await keys(host, '1/2+x^2');
  const formula = place(find(host, '.typed math'));
  await keys(host, '{Escape}');
  expectThere(place(find(host, 'svg.drawing math')), formula);
});
