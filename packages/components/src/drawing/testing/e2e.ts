/**
 * The end-to-end driver of `<astl-drawing>` (see testing/e2e.ts): lines and shapes between points of the squares, drawn
 * on the sheet with a letter for the tool, the arrow keys and Space; where the page has no room to draw in, in the
 * window its button opens. Test-only.
 */
import { type E2eDriver, type Key, press } from '../../testing/e2e.js';

type Point = readonly [x: number, y: number];
interface Item {
  readonly type: string;
  readonly from?: Point;
  readonly to?: Point;
  readonly at?: Point;
  readonly size?: Point;
}

/** A square of the sheet (DRAWING_SQUARE: this file imports types only), and where the first arrow puts the cursor. */
const G = 20;
const FIRST: Point = [80, 80];
/** The tools' letters and the words of the button that opens an empty board, as the player's `messages/board` have them. */
const LETTERS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  en: { line: 'L', arrow: 'A', rect: 'R', ellipse: 'O' },
  pl: { line: 'L', arrow: 'S', rect: 'P', ellipse: 'K' },
};
const OPEN: readonly string[] = ['Open the board', 'Otwórz tablicę'];

const itemsOf = (value: string): readonly Item[] => (JSON.parse(value) as { items: readonly Item[] }).items;
const pointsOf = ({ from, to, at, size }: Item): readonly Point[] =>
  from !== undefined && to !== undefined
    ? [from, to]
    : at !== undefined && size !== undefined
      ? [at, [at[0] + size[0], at[1] + size[1]]]
      : [];

export const driver: E2eDriver = {
  tag: 'astl-drawing',
  focus: ({ tag, data, text }) =>
    tag !== 'astl-drawing'
      ? {}
      : data.paper !== undefined
        ? { kind: 'board' }
        : OPEN.includes(text)
          ? { kind: 'board card' }
          : {},
  slots: ({ kind, host }) => (kind.startsWith('board') ? [host] : []),
  async enter(page, { kind }, values) {
    const card = kind === 'board card';
    if (card) await press(page, 'Enter');
    // The sheet has the focus: its own, or that of the window that opens over the page.
    const sheet = await page.waitForFunction(() => {
      let el = document.activeElement;
      while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
      return el?.matches('.sheet[tabindex]') ? el.closest<HTMLElement>('.board') : null;
    });
    const letters = LETTERS[(await sheet.evaluate((board) => board?.lang)) ?? ''] ?? {};
    const go = (by: number, more: Key, less: Key): Promise<void> =>
      press(page, ...Array.from({ length: Math.abs(by) / G }, () => (by > 0 ? more : less)));
    for (const value of values.values()) {
      await press(page, 'ArrowRight');
      let at = FIRST;
      for (const item of itemsOf(value)) {
        await page.keyboard.press(letters[item.type] ?? '');
        for (const to of pointsOf(item)) {
          await go(to[0] - at[0], 'ArrowRight', 'ArrowLeft');
          await go(to[1] - at[1], 'ArrowDown', 'ArrowUp');
          await press(page, 'Space');
          at = to;
        }
        // The letter once more lets go of a line, which would go on from its end: then Escape closes the window.
        if (card) await page.keyboard.press(letters[item.type] ?? '');
      }
    }
    if (card) await press(page, 'Escape');
    return false;
  },
  // A pen's path, a text and a formula (as wide as their font makes them) and other looks are left to other tests.
  playable: (_element, values) =>
    Object.values(values)
      .flatMap(itemsOf)
      .every(
        (item) =>
          Object.hasOwn(LETTERS.en ?? {}, item.type) &&
          Object.keys(item).length === 3 &&
          pointsOf(item)
            .flat()
            .every((n) => n % G === 0),
      )
      ? values
      : null,
};
