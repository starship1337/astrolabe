/**
 * The end-to-end driver of `<astl-order>` (see testing/e2e.ts): one tab stop for the list; arrows move the focus,
 * Space picks an item up, arrows move it, Space puts it down. Slots are the items, answered with 1-based positions.
 * Test-only.
 */
import type { Page } from '@playwright/test';
import { childrenOf, type E2eDriver, press } from '../../testing/e2e.js';

/** What the list of element `host` shows: item ids by position, the focused position and its arrow keys. */
function state(page: Page, host: string) {
  return page.evaluate((host) => {
    const el = document
      .querySelector('astl-player')
      ?.shadowRoot?.querySelector(`.canvas astl-order[id="${host}"]`);
    const root = el?.shadowRoot;
    if (!el || !root) throw new Error(`no <astl-order id="${host}">`);
    const buttons = [...root.querySelectorAll<HTMLButtonElement>('button.item')];
    const horizontal = el.getAttribute('variant') === 'horizontal';
    const rtl = getComputedStyle(el).direction === 'rtl';
    return {
      items: buttons.map((b) => b.dataset.item ?? ''),
      focus: buttons.indexOf(root.activeElement as HTMLButtonElement),
      back: horizontal ? (rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp',
      forward: horizontal ? (rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown',
    } as const;
  }, host);
}

/**
 * Arranges the focused list into the positions of `values` (item to position): for each position in turn, arrows move
 * the focus to the item that belongs there, Space picks it up, arrows move it into place, Space puts it down. When
 * nothing has to move, one item is put down where it is, so the list counts as answered.
 */
async function arrange(page: Page, host: string, values: ReadonlyMap<string, string>): Promise<void> {
  const wanted: string[] = [];
  for (const [item, position] of values) wanted[Number(position) - 1] = item;
  let moved = false;
  for (const [k, item] of wanted.entries()) {
    const now = await state(page, host);
    const from = now.items.indexOf(item ?? '');
    if (from < 0) throw new Error(`${host}: item ${item} is not shown`);
    if (from === k) continue;
    for (let at = now.focus; at < from; at++) await press(page, now.forward);
    for (let at = now.focus; at > from; at--) await press(page, now.back);
    await press(page, 'Space');
    for (let at = from; at > k; at--) await press(page, now.back);
    await press(page, 'Space');
    moved = true;
  }
  if (!moved) await press(page, 'Space', 'Space');
  const done = (await state(page, host)).items;
  if (done.join() !== wanted.join())
    throw new Error(`${host}: arranged ${done.join()}, wanted ${wanted.join()}`);
}

export const driver: E2eDriver = {
  tag: 'astl-order',
  focus: () => ({ kind: 'order' }),
  slots: (focus) => focus.slots,
  async enter(page, focus, values) {
    await arrange(page, focus.host, values);
    return false;
  },
  // A list sends a complete arrangement (every item its own position) or nothing.
  playable(element, values) {
    const items = childrenOf(element, 'astl-item').map((i) => i.attrs.id ?? '');
    const placed = items.map((item) => values[item] ?? '').sort();
    const wanted = items.map((_, k) => String(k + 1)).sort();
    return placed.join() === wanted.join() ? values : null;
  },
};
