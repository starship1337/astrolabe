/**
 * The end-to-end driver of `<astl-crossword>` (see testing/e2e.ts): everything is typed in the grid, clue by clue as
 * a student does: from the square the focus lands on, a letter per square (an arrow along the word over a square left
 * empty), then Tab to the next clue; a keyword the student types last, past the clue list, a letter per box (an arrow
 * over a box left empty). Test-only.
 */
import { type E2eDriver, press, probeFocus } from '../../testing/e2e.js';

const LETTER = /^\p{L}$/u;

export const driver: E2eDriver = {
  tag: 'astl-crossword',
  focus: (focus) =>
    focus.data.cell !== undefined
      ? { kind: 'square' }
      : focus.data.box !== undefined
        ? { kind: 'box' }
        : focus.data.index !== undefined
          ? { kind: 'clue' }
          : {},
  // The grid's stop enters every letter, the keyword's boxes too (on past the clue list).
  slots: (focus) => (focus.kind === 'square' ? focus.slots : []),
  async enter(page, focus, values) {
    // The words in clue order, with their squares (row x columns + column) and slots, read from the element.
    const words = await page.evaluate((host) => {
      const root = document.querySelector('astl-player')?.shadowRoot ?? document;
      const el = root.querySelector(`[id="${host}"]`) as HTMLElement;
      const columns = Number(el.getAttribute('columns'));
      const placed = [...el.querySelectorAll(':scope > astl-crossword-word')].map((w) => {
        const [row, column, length] = ['row', 'column', 'length'].map((a) => Number(w.getAttribute(a)));
        const down = w.getAttribute('direction') === 'down';
        const squares = Array.from(
          { length: length ?? 0 },
          (_, k) => ((row ?? 0) + (down ? k : 0)) * columns + (column ?? 0) + (down ? 0 : k),
        );
        return { down, squares };
      });
      const open = [...new Set(placed.flatMap((w) => w.squares))].sort((a, b) => a - b);
      const ids = (el.getAttribute('cells') ?? '').split(' ');
      return placed.map((w) => ({ ...w, slots: w.squares.map((sq) => ids[open.indexOf(sq)] ?? '') }));
    }, focus.host);
    const boxes = await page.evaluate((host) => {
      const root = document.querySelector('astl-player')?.shadowRoot ?? document;
      const el = root.querySelector(`[id="${host}"]`) as HTMLElement;
      return (el.getAttribute('keyword-cells') ?? '').split(' ').filter(Boolean);
    }, focus.host);
    for (const [k, word] of words.entries()) {
      if (k > 0) await press(page, 'Tab');
      const from = Math.max(0, word.squares.indexOf(Number((await probeFocus(page)).data.cell)));
      const last = word.slots.findLastIndex((slot, j) => j >= from && values.has(slot));
      for (let j = from; j <= last; j++) {
        const value = values.get(word.slots[j] ?? '');
        if (value === undefined) await press(page, word.down ? 'ArrowDown' : 'ArrowRight');
        else await page.keyboard.type(value);
      }
    }
    const last = boxes.findLastIndex((slot) => values.has(slot));
    if (last >= 0) {
      // Past the clue list, the keyword's boxes are one more stop.
      await press(page, 'Tab', 'Tab');
      for (let j = 0; j <= last; j++) {
        const value = values.get(boxes[j] ?? '');
        if (value === undefined) await press(page, 'ArrowRight');
        else await page.keyboard.type(value);
      }
    }
    // The focus stays on the last clue (or box): the next Tab leaves the element.
    return false;
  },
  // One letter per square, as a keyboard types it (composed, any case); the element keeps it in capitals.
  playable(_element, values) {
    const sent: Record<string, string> = {};
    for (const [slot, value] of Object.entries(values)) {
      const letter = value.trim().normalize('NFC').toUpperCase().normalize('NFC');
      if (!LETTER.test(letter)) return null;
      sent[slot] = letter;
    }
    return sent;
  },
};
