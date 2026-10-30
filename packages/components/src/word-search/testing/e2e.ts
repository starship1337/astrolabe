/**
 * The end-to-end driver of `<astl-word-search>` (see testing/e2e.ts). Everything is entered from the grid: for each
 * word the arrow keys to its first letter, Enter, the arrow keys to its last letter, Enter; for a clue first Tab to
 * its button and Enter, which brings the focus back to the grid. Test-only.
 */
import type { Page } from '@playwright/test';
import { childrenOf, type E2eDriver, press, probeFocus } from '../../testing/e2e.js';

type Cell = readonly [number, number];

const SPAN = /^r([1-9]\d?)c([1-9]\d?)-r([1-9]\d?)c([1-9]\d?)$/;

/** The cells of a span in a `size` x `size` grid when it is a straight line of 2 or more cells, else null. */
function cellsOf(span: string, size: number): Cell[] | null {
  const m = SPAN.exec(span);
  if (m === null) return null;
  const [r1, c1, r2, c2] = m.slice(1).map((n) => Number(n) - 1) as [number, number, number, number];
  const steps = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1));
  const straight = r1 === r2 || c1 === c2 || Math.abs(r2 - r1) === Math.abs(c2 - c1);
  if (steps === 0 || !straight || ![r1, c1, r2, c2].every((n) => n < size)) return null;
  return Array.from(
    { length: steps + 1 },
    (_, i): Cell => [r1 + ((r2 - r1) / steps) * i, c1 + ((c2 - c1) / steps) * i],
  );
}

/** Row and column of the focused cell. */
function activeCell(page: Page): Promise<Cell> {
  return page.evaluate(() => {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    const size = el?.parentElement?.children.length ?? 1;
    const index = Number((el as HTMLElement | null)?.dataset.cell ?? 0);
    return [Math.floor(index / size), index % size] as const;
  });
}

/** Arrow keys to `to`, then Enter. */
async function moveAndPress(page: Page, to: Cell): Promise<void> {
  const [r, c] = await activeCell(page);
  for (let i = r; i < to[0]; i++) await press(page, 'ArrowDown');
  for (let i = r; i > to[0]; i--) await press(page, 'ArrowUp');
  for (let i = c; i < to[1]; i++) await press(page, 'ArrowRight');
  for (let i = c; i > to[1]; i--) await press(page, 'ArrowLeft');
  await press(page, 'Enter');
}

export const driver: E2eDriver = {
  tag: 'astl-word-search',
  focus: (focus) =>
    focus.data.cell !== undefined
      ? { kind: 'cell' }
      : focus.data.item === undefined
        ? {}
        : { kind: focus.data.clue === undefined ? 'word' : 'clue', value: focus.data.item },
  slots: (focus) => (focus.kind === 'cell' ? focus.slots : []),
  async enter(page, focus, values) {
    const clues = await page.evaluate(
      ([host, ids]) => {
        const root = document.querySelector('astl-player')?.shadowRoot ?? document;
        const element = root.querySelector(`[id="${host}"]`);
        return ids.filter((id) => element?.querySelector(`[id="${id}"]`)?.hasAttribute('clue'));
      },
      [focus.host, [...values.keys()]] as const,
    );
    for (const [slot, span] of values) {
      if (clues.includes(slot)) {
        for (let i = 0; i < 40 && (await probeFocus(page)).data.item !== slot; i++) await press(page, 'Tab');
        await press(page, 'Enter');
      }
      const [from, to] = span.split('-').map((end) => {
        const [, r = '1', c = '1'] = /^r(\d+)c(\d+)$/.exec(end) ?? [];
        return [Number(r) - 1, Number(c) - 1] as const;
      }) as [Cell, Cell];
      await moveAndPress(page, from);
      await moveAndPress(page, to);
    }
    return false;
  },
  playable(element, values) {
    const rows = (element.attrs.grid ?? '').split(' ').map((row) => [...row]);
    const entries = childrenOf(element, 'astl-search-word');
    for (const [slot, span] of Object.entries(values)) {
      const entry = entries.find((e) => e.attrs.id === slot);
      const cells = cellsOf(span, rows.length);
      if (entry === undefined || cells === null) return null;
      if (Object.hasOwn(entry.attrs, 'clue')) continue;
      const letters = cells.map(([r, c]) => rows[r]?.[c] ?? '').join('');
      const word = entry.children.map((n) => (n.type === 'text' ? n.value : '')).join('');
      if (letters !== word && [...letters].reverse().join('') !== word) return null;
    }
    return values;
  },
};
