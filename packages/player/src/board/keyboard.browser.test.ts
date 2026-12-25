/** The board by the keyboard alone: letters, commands, the cursor over the squares, the rows of buttons. */
import type { DrawingItem } from '@astl/core/drawing';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  all,
  type BoardHost,
  boardWindow,
  button,
  click,
  drag,
  drawn,
  find,
  focused,
  keys,
  mountBoard,
  onSheet,
  press,
  settled,
} from '../testing/board.js';

beforeAll(() => boardWindow());
afterEach(() => document.body.replaceChildren());

const chosen = (host: BoardHost): string | null | undefined =>
  find(host, '[data-row="tools"] [aria-pressed="true"]')?.getAttribute('aria-label');
/** Where the cursor is, in squares. */
const cursor = (host: BoardHost): readonly number[] | null => {
  const [, x, y] = /M(\S+) (\S+)h/.exec(find(host, '.cursor')?.getAttribute('d') ?? '') ?? [];
  return x === undefined ? null : [(Number(x) + 12) / 20, Number(y) / 20];
};
const shift = (key: string): string => `{Shift>}{${key}}{/Shift}`;
const control = (key: string): string => `{Control>}${key}{/Control}`;

const RECT: DrawingItem = { type: 'rect', at: [100, 100], size: [120, 80] };
const LINE: DrawingItem = { type: 'line', from: [300, 100], to: [400, 100] };
const TEXT: DrawingItem = { type: 'text', at: [300, 200], text: '24 m', size: [47, 26] };

describe('letters', () => {
  it.each([
    [
      'pl',
      {
        Z: 'Zaznacz i przesuń',
        R: 'Rysuj',
        G: 'Gumka',
        L: 'Linia',
        S: 'Strzałka',
        P: 'Prostokąt',
        K: 'Koło i elipsa',
        T: 'Tekst',
        W: 'Wzór i obliczenia',
        U: 'Układ współrzędnych',
      },
    ],
    [
      'en',
      {
        V: 'Select and move',
        D: 'Draw',
        E: 'Eraser',
        L: 'Line',
        A: 'Arrow',
        R: 'Rectangle',
        O: 'Circle and ellipse',
        T: 'Text',
        F: 'Formula and calculations',
        G: 'Axes',
      },
    ],
  ])('choose the tools in the language of the page: %s', async (lang, tools) => {
    const host = await mountBoard({ lang, tools: ['draw', 'text', 'formula', 'axes'] });
    await onSheet(host);
    for (const [letter, name] of Object.entries(tools)) {
      await keys(host, letter.toLowerCase());
      expect(chosen(host)).toBe(name);
      expect(host.said.at(-1), 'said, as nothing else tells it').toBe(name);
      // Named where they are looked for: in the button's own shortcut.
      expect(button(host, name).getAttribute('aria-keyshortcuts')).toBe(letter);
    }
    expect(focused(host)).toBe(find(host, '.sheet'));
  });

  it('work from a button of the board too, and take the focus to the sheet', async () => {
    const host = await mountBoard();
    button(host, 'Rysuj').focus();
    await keys(host, 'l');
    expect([chosen(host), focused(host)]).toEqual(['Linia', find(host, '.sheet')]);
  });

  it('do nothing with a command key, nor for a tool the author left out', async () => {
    const host = await mountBoard({ tools: ['draw', 'text'] });
    await onSheet(host);
    await keys(host, 'p', control('l'), '{Alt>}l{/Alt}', 'w');
    expect(chosen(host)).toBe('Prostokąt');
    expect(all(host, '[data-row="tools"] .tool').map((one) => one.ariaLabel)).not.toContain(
      'Wzór i obliczenia',
    );
  });
});

describe('the cursor', () => {
  it('comes with the first arrow key, goes by squares, and is said', async () => {
    const host = await mountBoard();
    await onSheet(host);
    expect(cursor(host)).toBeNull();
    await keys(host, '{ArrowRight}');
    expect(cursor(host)).toEqual([4, 4]);
    await keys(host, '{ArrowRight}', '{ArrowDown}', shift('ArrowDown'), '{ArrowUp}', '{ArrowLeft}');
    expect(cursor(host)).toEqual([4, 9]);
    expect(host.said).toEqual([
      'Kratka 4, 4',
      'Kratka 5, 4',
      'Kratka 5, 5',
      'Kratka 5, 10',
      'Kratka 5, 9',
      'Kratka 4, 9',
    ]);
    // It stays on the sheet, and shows only while the sheet has the focus.
    await keys(host, shift('ArrowLeft'));
    expect(cursor(host)).toEqual([0, 9]);
    button(host, 'Rysuj').focus();
    await settled(host);
    expect(cursor(host)).toBeNull();
  });

  it('leaves the page where it is: the arrow keys are the board’s', async () => {
    const host = await mountBoard();
    const passed: boolean[] = [];
    document.body.addEventListener('keydown', (event) => passed.push(event.defaultPrevented), {
      once: false,
    });
    await onSheet(host);
    await keys(host, '{ArrowRight}', ' ');
    expect(passed).toEqual([true, true]);
    expect(find(host, '.board')?.hasAttribute('data-own-keys')).toBe(true);
  });

  it('draws with the pen and the line from point to point, until Escape', async () => {
    const host = await mountBoard();
    await onSheet(host);
    await keys(host, '{ArrowRight}', ' ', shift('ArrowRight'));
    // What is being drawn shows, and is not on the board yet.
    expect(find(host, 'svg.drawing > path:not(.cursor)'), 'the line so far').not.toBeNull();
    expect(host.value).toBe('');
    await keys(host, ' ', shift('ArrowDown'), '{Enter}', '{Escape}', '{ArrowUp}', ' ');
    expect(drawn(host)).toEqual([
      { type: 'line', from: [80, 80], to: [180, 80] },
      { type: 'line', from: [180, 80], to: [180, 180] },
    ]);
    expect(host.said).toContain('Dodano: linia');
    expect(host.said).toContain('Początek. Strzałki prowadzą dalej, spacja kończy.');
  });

  it('draws a shape between two points, and is done', async () => {
    const host = await mountBoard();
    await onSheet(host);
    await keys(host, 'p', '{ArrowRight}', ' ', shift('ArrowRight'), '{ArrowDown}', '{ArrowDown}', ' ');
    expect(host.said.at(-1)).toBe('Dodano: prostokąt');
    // The next point begins another one.
    await keys(host, '{ArrowDown}', ' ');
    expect(host.said.at(-1)).toMatch(/^Początek/);
    expect(drawn(host)).toEqual([{ type: 'rect', at: [80, 80], size: [100, 40] }]);
  });

  it('sets a text and a formula, which are typed at once', async () => {
    const host = await mountBoard();
    await onSheet(host);
    await keys(host, 't', '{ArrowRight}', ' ', 'bok', '{Escape}');
    expect(focused(host)).toBe(find(host, '.sheet'));
    await keys(host, 'w', '{ArrowDown}', '{ArrowDown}', '{Enter}');
    await vi.waitFor(async () => {
      await settled(host);
      expect(focused(host)?.className).toBe('formula-input');
    });
    await keys(host, '1+1', '{Escape}');
    expect(drawn(host)).toMatchObject([
      { type: 'text', at: [80, 80], text: 'bok' },
      { type: 'formula', at: [80, 120], latex: '1+1' },
    ]);
  });

  it('picks what is under it, moves it, opens it and lets go of it', async () => {
    const host = await mountBoard({ items: [RECT, TEXT] });
    await onSheet(host);
    await keys(host, 'z', '{ArrowRight}', shift('ArrowRight'), '{ArrowDown}', ' ');
    // At 9, 5: on the upper line of the rectangle.
    expect(host.said.at(-1)).toBe('Zaznaczono 1 element');
    await keys(host, '{ArrowDown}', shift('ArrowRight'), '{Escape}');
    expect(drawn(host)[0]).toEqual({ ...RECT, at: [200, 120] });
    expect(all(host, '.picked')).toHaveLength(0);
    // Presses in a row are one step.
    await keys(host, control('z'));
    expect(drawn(host)[0]).toEqual(RECT);
    await click(host, [310, 210]);
    await onSheet(host);
    await keys(host, '{Enter}', '!', '{Escape}');
    expect(drawn(host)[1]).toMatchObject({ text: '24 m!' });
  });

  it('rubs out what is under it', async () => {
    const host = await mountBoard({ items: [RECT, LINE] });
    await onSheet(host);
    await keys(host, 'g', '{ArrowRight}', shift('ArrowRight'), '{ArrowDown}', ' ');
    expect(drawn(host)).toEqual([LINE]);
    expect(host.said.at(-1)).toBe('Usunięto');
    await keys(host, ' ');
    expect(host.said.at(-1)).toBe('Nic tu nie ma');
  });
});

describe('commands', () => {
  it('undo, redo, pick all, copy and delete', async () => {
    const host = await mountBoard({ items: [RECT, LINE] });
    await onSheet(host);
    await keys(host, control('a'));
    expect([chosen(host), host.said.at(-1)]).toEqual(['Zaznacz i przesuń', 'Zaznaczono 2 elementy']);
    await keys(host, control('d'));
    expect(drawn(host)).toHaveLength(4);
    await keys(host, '{Delete}');
    expect(drawn(host)).toEqual([RECT, LINE]);
    await keys(host, control('z'), control('z'));
    expect(drawn(host)).toEqual([RECT, LINE]);
    await keys(host, control('{Shift>}z{/Shift}'));
    expect(drawn(host)).toHaveLength(4);
    await keys(host, control('y'));
    expect(drawn(host)).toEqual([RECT, LINE]);
  });

  it('Backspace deletes what is picked, and goes nowhere with nothing picked', async () => {
    const host = await mountBoard({ items: [RECT, LINE] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [100, 140]);
    await keys(host, '{Backspace}', '{Backspace}');
    expect(drawn(host)).toEqual([LINE]);
  });

  it('Escape lets go of a line half drawn with the pointer', async () => {
    const host = await mountBoard();
    await press(host, 'Linia');
    await onSheet(host);
    await keys(host, '{ArrowRight}', ' ', '{ArrowRight}', '{Escape}', ' ');
    expect(host.value).toBe('');
    // With the keyboard's line let go, the pointer draws its own.
    await drag(host, [300, 100], [400, 100]);
    expect(drawn(host)).toEqual([LINE]);
  });
});

describe('the rows of buttons', () => {
  it('have one tab stop each, which the arrow keys move, and the sheet has its own', async () => {
    const host = await mountBoard({ items: [RECT] });
    const start = document.createElement('button');
    document.body.prepend(start);
    start.focus();
    const stops: (string | null | undefined)[] = [];
    for (let i = 0; i < 4; i++) {
      await userEvent.tab();
      stops.push(focused(host)?.getAttribute('aria-label') ?? focused(host)?.textContent?.trim());
    }
    expect(stops.map((stop) => stop?.slice(0, 16))).toEqual([
      'Zaznacz i przesu',
      expect.any(String),
      'Kolor podstawowy',
      'Cały ekran',
    ]);
    button(host, 'Zaznacz i przesuń').focus();
    await keys(host, '{ArrowRight}');
    expect(focused(host)).toBe(button(host, 'Rysuj'));
    await keys(host, '{ArrowLeft}', '{ArrowLeft}');
    expect(focused(host)).toBe(button(host, 'Wyczyść tablicę'));
    // The cursor on the sheet stays where it is.
    expect(host.said).toEqual([]);
    await keys(host, '{ArrowRight}', '{ArrowRight}', '{ArrowRight}', '{Enter}');
    expect([chosen(host), focused(host)]).toEqual(['Gumka', button(host, 'Gumka')]);
  });

  it('a button that does nothing now stays in the row and says so', async () => {
    const host = await mountBoard();
    button(host, 'Cofnij').focus();
    await keys(host, '{Enter}');
    expect(focused(host)).toBe(button(host, 'Cofnij'));
    expect(button(host, 'Cofnij').getAttribute('aria-disabled')).toBe('true');
    expect(host.said).toEqual([]);
  });

  it('gone buttons leave the focus on the sheet', async () => {
    const host = await mountBoard({ items: [RECT] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [100, 140]);
    button(host, 'Usuń').focus();
    await keys(host, '{Enter}');
    expect([host.value, focused(host)]).toEqual(['', find(host, '.sheet')]);
  });
});
